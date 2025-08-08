from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, time
import hashlib
import jwt
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# JWT settings
SECRET_KEY = "clinic-front-desk-secret-key"  # In production, use environment variable
ALGORITHM = "HS256"
security = HTTPBearer()

# Enums
class QueueStatus(str, Enum):
    waiting = "waiting"
    with_doctor = "with_doctor"
    completed = "completed"

class AppointmentStatus(str, Enum):
    booked = "booked"
    completed = "completed"
    cancelled = "cancelled"

# Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    role: str = "front_desk"
    created_at: datetime = Field(default_factory=datetime.utcnow)

class UserCreate(BaseModel):
    username: str
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

class Doctor(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    specialization: str
    gender: str
    location: str
    start_time: str  # Format: "09:00"
    end_time: str    # Format: "17:00"
    available: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)

class DoctorCreate(BaseModel):
    name: str
    specialization: str
    gender: str
    location: str
    start_time: str
    end_time: str
    available: bool = True

class Patient(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    contact: str
    age: Optional[int] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

class PatientCreate(BaseModel):
    name: str
    contact: str
    age: Optional[int] = None

class QueueEntry(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    patient_id: str
    patient_name: str
    queue_number: int
    status: QueueStatus = QueueStatus.waiting
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class QueueEntryCreate(BaseModel):
    patient_name: str
    patient_contact: str
    patient_age: Optional[int] = None

class QueueStatusUpdate(BaseModel):
    status: QueueStatus

class Appointment(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    patient_id: str
    patient_name: str
    doctor_id: str
    doctor_name: str
    appointment_date: str  # Format: "2025-01-15"
    appointment_time: str  # Format: "10:00"
    status: AppointmentStatus = AppointmentStatus.booked
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class AppointmentCreate(BaseModel):
    patient_name: str
    patient_contact: str
    patient_age: Optional[int] = None
    doctor_id: str
    appointment_date: str
    appointment_time: str

class AppointmentUpdate(BaseModel):
    appointment_date: Optional[str] = None
    appointment_time: Optional[str] = None
    status: Optional[AppointmentStatus] = None

# Helper functions
def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

def create_access_token(data: dict):
    encoded_jwt = jwt.encode(data, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        user = await db.users.find_one({"username": username})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return User(**user)
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")

# Authentication endpoints
@api_router.post("/register")
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"username": user_data.username})
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already registered")
    
    # Create user
    user_dict = {
        "id": str(uuid.uuid4()),
        "username": user_data.username,
        "password": hash_password(user_data.password),
        "role": "front_desk",
        "created_at": datetime.utcnow()
    }
    await db.users.insert_one(user_dict)
    
    # Create token
    access_token = create_access_token(data={"sub": user_data.username})
    return {"access_token": access_token, "token_type": "bearer", "username": user_data.username}

@api_router.post("/login")
async def login(user_data: UserLogin):
    # Find user
    user = await db.users.find_one({"username": user_data.username})
    if not user or user["password"] != hash_password(user_data.password):
        raise HTTPException(status_code=401, detail="Incorrect username or password")
    
    # Create token
    access_token = create_access_token(data={"sub": user_data.username})
    return {"access_token": access_token, "token_type": "bearer", "username": user_data.username}

# Doctor endpoints
@api_router.post("/doctors", response_model=Doctor)
async def create_doctor(doctor_data: DoctorCreate, current_user: User = Depends(get_current_user)):
    doctor_dict = doctor_data.dict()
    doctor_obj = Doctor(**doctor_dict)
    await db.doctors.insert_one(doctor_obj.dict())
    return doctor_obj

@api_router.get("/doctors", response_model=List[Doctor])
async def get_doctors(
    specialization: Optional[str] = None,
    location: Optional[str] = None,
    available: Optional[bool] = None,
    current_user: User = Depends(get_current_user)
):
    query = {}
    if specialization:
        query["specialization"] = {"$regex": specialization, "$options": "i"}
    if location:
        query["location"] = {"$regex": location, "$options": "i"}
    if available is not None:
        query["available"] = available
    
    doctors = await db.doctors.find(query).to_list(1000)
    return [Doctor(**doctor) for doctor in doctors]

@api_router.get("/doctors/{doctor_id}", response_model=Doctor)
async def get_doctor(doctor_id: str, current_user: User = Depends(get_current_user)):
    doctor = await db.doctors.find_one({"id": doctor_id})
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")
    return Doctor(**doctor)

@api_router.put("/doctors/{doctor_id}", response_model=Doctor)
async def update_doctor(doctor_id: str, doctor_data: DoctorCreate, current_user: User = Depends(get_current_user)):
    doctor = await db.doctors.find_one({"id": doctor_id})
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")
    
    update_data = doctor_data.dict()
    await db.doctors.update_one({"id": doctor_id}, {"$set": update_data})
    
    updated_doctor = await db.doctors.find_one({"id": doctor_id})
    return Doctor(**updated_doctor)

@api_router.delete("/doctors/{doctor_id}")
async def delete_doctor(doctor_id: str, current_user: User = Depends(get_current_user)):
    doctor = await db.doctors.find_one({"id": doctor_id})
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")
    
    await db.doctors.delete_one({"id": doctor_id})
    return {"message": "Doctor deleted successfully"}

# Patient endpoints
@api_router.post("/patients", response_model=Patient)
async def create_patient(patient_data: PatientCreate, current_user: User = Depends(get_current_user)):
    patient_dict = patient_data.dict()
    patient_obj = Patient(**patient_dict)
    await db.patients.insert_one(patient_obj.dict())
    return patient_obj

@api_router.get("/patients", response_model=List[Patient])
async def get_patients(current_user: User = Depends(get_current_user)):
    patients = await db.patients.find().to_list(1000)
    return [Patient(**patient) for patient in patients]

# Queue endpoints
@api_router.post("/queue", response_model=QueueEntry)
async def add_to_queue(queue_data: QueueEntryCreate, current_user: User = Depends(get_current_user)):
    # Create patient first
    patient_dict = {
        "name": queue_data.patient_name,
        "contact": queue_data.patient_contact,
        "age": queue_data.patient_age
    }
    patient_obj = Patient(**patient_dict)
    await db.patients.insert_one(patient_obj.dict())
    
    # Get next queue number
    last_queue_entry = await db.queue.find().sort("queue_number", -1).limit(1).to_list(1)
    next_queue_number = 1 if not last_queue_entry else last_queue_entry[0]["queue_number"] + 1
    
    # Create queue entry
    queue_entry_dict = {
        "patient_id": patient_obj.id,
        "patient_name": queue_data.patient_name,
        "queue_number": next_queue_number,
        "status": QueueStatus.waiting,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    queue_entry_obj = QueueEntry(**queue_entry_dict)
    await db.queue.insert_one(queue_entry_obj.dict())
    
    return queue_entry_obj

@api_router.get("/queue", response_model=List[QueueEntry])
async def get_queue(current_user: User = Depends(get_current_user)):
    queue_entries = await db.queue.find().sort("queue_number", 1).to_list(1000)
    return [QueueEntry(**entry) for entry in queue_entries]

@api_router.put("/queue/{queue_id}/status", response_model=QueueEntry)
async def update_queue_status(queue_id: str, status_update: QueueStatusUpdate, current_user: User = Depends(get_current_user)):
    queue_entry = await db.queue.find_one({"id": queue_id})
    if not queue_entry:
        raise HTTPException(status_code=404, detail="Queue entry not found")
    
    update_data = {
        "status": status_update.status,
        "updated_at": datetime.utcnow()
    }
    await db.queue.update_one({"id": queue_id}, {"$set": update_data})
    
    updated_entry = await db.queue.find_one({"id": queue_id})
    return QueueEntry(**updated_entry)

@api_router.delete("/queue/{queue_id}")
async def remove_from_queue(queue_id: str, current_user: User = Depends(get_current_user)):
    queue_entry = await db.queue.find_one({"id": queue_id})
    if not queue_entry:
        raise HTTPException(status_code=404, detail="Queue entry not found")
    
    await db.queue.delete_one({"id": queue_id})
    return {"message": "Queue entry removed successfully"}

# Appointment endpoints
@api_router.post("/appointments", response_model=Appointment)
async def create_appointment(appointment_data: AppointmentCreate, current_user: User = Depends(get_current_user)):
    # Get doctor info
    doctor = await db.doctors.find_one({"id": appointment_data.doctor_id})
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")
    
    # Create patient first
    patient_dict = {
        "name": appointment_data.patient_name,
        "contact": appointment_data.patient_contact,
        "age": appointment_data.patient_age
    }
    patient_obj = Patient(**patient_dict)
    await db.patients.insert_one(patient_obj.dict())
    
    # Check for conflicting appointments
    existing_appointment = await db.appointments.find_one({
        "doctor_id": appointment_data.doctor_id,
        "appointment_date": appointment_data.appointment_date,
        "appointment_time": appointment_data.appointment_time,
        "status": {"$ne": AppointmentStatus.cancelled}
    })
    
    if existing_appointment:
        raise HTTPException(status_code=400, detail="Time slot already booked")
    
    # Create appointment
    appointment_dict = {
        "patient_id": patient_obj.id,
        "patient_name": appointment_data.patient_name,
        "doctor_id": appointment_data.doctor_id,
        "doctor_name": doctor["name"],
        "appointment_date": appointment_data.appointment_date,
        "appointment_time": appointment_data.appointment_time,
        "status": AppointmentStatus.booked,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    appointment_obj = Appointment(**appointment_dict)
    await db.appointments.insert_one(appointment_obj.dict())
    
    return appointment_obj

@api_router.get("/appointments", response_model=List[Appointment])
async def get_appointments(current_user: User = Depends(get_current_user)):
    appointments = await db.appointments.find().sort("appointment_date", 1).to_list(1000)
    return [Appointment(**appointment) for appointment in appointments]

@api_router.get("/appointments/{appointment_id}", response_model=Appointment)
async def get_appointment(appointment_id: str, current_user: User = Depends(get_current_user)):
    appointment = await db.appointments.find_one({"id": appointment_id})
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")
    return Appointment(**appointment)

@api_router.put("/appointments/{appointment_id}", response_model=Appointment)
async def update_appointment(appointment_id: str, appointment_update: AppointmentUpdate, current_user: User = Depends(get_current_user)):
    appointment = await db.appointments.find_one({"id": appointment_id})
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")
    
    update_data = {k: v for k, v in appointment_update.dict().items() if v is not None}
    update_data["updated_at"] = datetime.utcnow()
    
    await db.appointments.update_one({"id": appointment_id}, {"$set": update_data})
    
    updated_appointment = await db.appointments.find_one({"id": appointment_id})
    return Appointment(**updated_appointment)

@api_router.delete("/appointments/{appointment_id}")
async def cancel_appointment(appointment_id: str, current_user: User = Depends(get_current_user)):
    appointment = await db.appointments.find_one({"id": appointment_id})
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")
    
    await db.appointments.update_one(
        {"id": appointment_id}, 
        {"$set": {"status": AppointmentStatus.cancelled, "updated_at": datetime.utcnow()}}
    )
    return {"message": "Appointment cancelled successfully"}

# Dashboard endpoint
@api_router.get("/dashboard")
async def get_dashboard_stats(current_user: User = Depends(get_current_user)):
    total_doctors = await db.doctors.count_documents({})
    total_patients = await db.patients.count_documents({})
    queue_count = await db.queue.count_documents({"status": {"$ne": QueueStatus.completed}})
    today_appointments = await db.appointments.count_documents({
        "appointment_date": datetime.now().strftime("%Y-%m-%d"),
        "status": {"$ne": AppointmentStatus.cancelled}
    })
    
    return {
        "total_doctors": total_doctors,
        "total_patients": total_patients,
        "queue_count": queue_count,
        "today_appointments": today_appointments
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()