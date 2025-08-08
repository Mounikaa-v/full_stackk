import requests
import sys
from datetime import datetime, timedelta
import json

class ClinicAPITester:
    def __init__(self, base_url="https://6565f892-42d6-4189-97fe-5ca5890da2fc.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.created_resources = {
            'doctors': [],
            'queue_entries': [],
            'appointments': []
        }

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        if data:
            print(f"   Data: {json.dumps(data, indent=2)}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    if isinstance(response_data, dict) and 'id' in response_data:
                        print(f"   Response ID: {response_data['id']}")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"   Error: {error_detail}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_login(self):
        """Test login with existing user"""
        print("\n" + "="*50)
        print("TESTING AUTHENTICATION")
        print("="*50)
        
        success, response = self.run_test(
            "Login with existing user",
            "POST",
            "login",
            200,
            data={"username": "frontdesk1", "password": "password123"}
        )
        if success and 'access_token' in response:
            self.token = response['access_token']
            print(f"   Token obtained: {self.token[:20]}...")
            return True
        return False

    def test_doctors_crud(self):
        """Test doctor CRUD operations"""
        print("\n" + "="*50)
        print("TESTING DOCTOR MANAGEMENT")
        print("="*50)
        
        # Test create doctor
        doctor_data = {
            "name": "Sarah Johnson",
            "specialization": "Cardiology",
            "gender": "Female",
            "location": "Building A",
            "start_time": "09:00",
            "end_time": "17:00",
            "available": True
        }
        
        success, doctor = self.run_test(
            "Create Doctor - Dr. Sarah Johnson",
            "POST",
            "doctors",
            200,
            data=doctor_data
        )
        
        if success and 'id' in doctor:
            self.created_resources['doctors'].append(doctor['id'])
            
            # Test get all doctors
            self.run_test(
                "Get All Doctors",
                "GET",
                "doctors",
                200
            )
            
            # Test get specific doctor
            self.run_test(
                f"Get Doctor by ID",
                "GET",
                f"doctors/{doctor['id']}",
                200
            )
            
            # Test update doctor
            update_data = {
                "name": "Sarah Johnson",
                "specialization": "Cardiology",
                "gender": "Female", 
                "location": "Building A - Room 101",
                "start_time": "08:00",
                "end_time": "16:00",
                "available": True
            }
            
            self.run_test(
                "Update Doctor",
                "PUT",
                f"doctors/{doctor['id']}",
                200,
                data=update_data
            )
            
        # Create second doctor
        doctor_data2 = {
            "name": "Michael Chen",
            "specialization": "Pediatrics",
            "gender": "Male",
            "location": "Building B",
            "start_time": "08:00",
            "end_time": "16:00",
            "available": True
        }
        
        success2, doctor2 = self.run_test(
            "Create Doctor - Dr. Michael Chen",
            "POST",
            "doctors",
            200,
            data=doctor_data2
        )
        
        if success2 and 'id' in doctor2:
            self.created_resources['doctors'].append(doctor2['id'])

    def test_queue_management(self):
        """Test queue management operations"""
        print("\n" + "="*50)
        print("TESTING QUEUE MANAGEMENT")
        print("="*50)
        
        # Test add to queue
        queue_data = {
            "patient_name": "John Smith",
            "patient_contact": "555-1234",
            "patient_age": 35
        }
        
        success, queue_entry = self.run_test(
            "Add Patient to Queue - John Smith",
            "POST",
            "queue",
            200,
            data=queue_data
        )
        
        if success and 'id' in queue_entry:
            self.created_resources['queue_entries'].append(queue_entry['id'])
            
            # Test get queue
            self.run_test(
                "Get Queue",
                "GET",
                "queue",
                200
            )
            
            # Test update queue status
            self.run_test(
                "Update Queue Status to 'with_doctor'",
                "PUT",
                f"queue/{queue_entry['id']}/status",
                200,
                data={"status": "with_doctor"}
            )
            
            self.run_test(
                "Update Queue Status to 'completed'",
                "PUT",
                f"queue/{queue_entry['id']}/status",
                200,
                data={"status": "completed"}
            )
        
        # Add second patient
        queue_data2 = {
            "patient_name": "Mary Johnson",
            "patient_contact": "555-5678",
            "patient_age": 28
        }
        
        success2, queue_entry2 = self.run_test(
            "Add Patient to Queue - Mary Johnson",
            "POST",
            "queue",
            200,
            data=queue_data2
        )
        
        if success2 and 'id' in queue_entry2:
            self.created_resources['queue_entries'].append(queue_entry2['id'])

    def test_appointments(self):
        """Test appointment booking operations"""
        print("\n" + "="*50)
        print("TESTING APPOINTMENT MANAGEMENT")
        print("="*50)
        
        if not self.created_resources['doctors']:
            print("❌ No doctors available for appointment testing")
            return
            
        doctor_id = self.created_resources['doctors'][0]
        tomorrow = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d")
        
        # Test create appointment
        appointment_data = {
            "patient_name": "Alice Brown",
            "patient_contact": "555-9999",
            "patient_age": 42,
            "doctor_id": doctor_id,
            "appointment_date": tomorrow,
            "appointment_time": "10:00"
        }
        
        success, appointment = self.run_test(
            "Book Appointment - Alice Brown",
            "POST",
            "appointments",
            200,
            data=appointment_data
        )
        
        if success and 'id' in appointment:
            self.created_resources['appointments'].append(appointment['id'])
            
            # Test get appointments
            self.run_test(
                "Get All Appointments",
                "GET",
                "appointments",
                200
            )
            
            # Test get specific appointment
            self.run_test(
                "Get Appointment by ID",
                "GET",
                f"appointments/{appointment['id']}",
                200
            )
            
            # Test cancel appointment
            self.run_test(
                "Cancel Appointment",
                "DELETE",
                f"appointments/{appointment['id']}",
                200
            )
        
        # Test booking conflict
        if len(self.created_resources['doctors']) > 1:
            appointment_data2 = {
                "patient_name": "Bob Wilson",
                "patient_contact": "555-7777",
                "patient_age": 30,
                "doctor_id": self.created_resources['doctors'][1],
                "appointment_date": tomorrow,
                "appointment_time": "14:00"
            }
            
            success2, appointment2 = self.run_test(
                "Book Second Appointment - Bob Wilson",
                "POST",
                "appointments",
                200,
                data=appointment_data2
            )
            
            if success2 and 'id' in appointment2:
                self.created_resources['appointments'].append(appointment2['id'])

    def test_dashboard(self):
        """Test dashboard statistics"""
        print("\n" + "="*50)
        print("TESTING DASHBOARD STATISTICS")
        print("="*50)
        
        success, stats = self.run_test(
            "Get Dashboard Statistics",
            "GET",
            "dashboard",
            200
        )
        
        if success:
            print(f"   Dashboard Stats:")
            print(f"   - Total Doctors: {stats.get('total_doctors', 0)}")
            print(f"   - Total Patients: {stats.get('total_patients', 0)}")
            print(f"   - Queue Count: {stats.get('queue_count', 0)}")
            print(f"   - Today's Appointments: {stats.get('today_appointments', 0)}")

    def cleanup_resources(self):
        """Clean up created test resources"""
        print("\n" + "="*50)
        print("CLEANING UP TEST RESOURCES")
        print("="*50)
        
        # Delete appointments
        for appointment_id in self.created_resources['appointments']:
            self.run_test(
                f"Delete Appointment {appointment_id}",
                "DELETE",
                f"appointments/{appointment_id}",
                200
            )
        
        # Delete queue entries
        for queue_id in self.created_resources['queue_entries']:
            self.run_test(
                f"Delete Queue Entry {queue_id}",
                "DELETE",
                f"queue/{queue_id}",
                200
            )
        
        # Delete doctors
        for doctor_id in self.created_resources['doctors']:
            self.run_test(
                f"Delete Doctor {doctor_id}",
                "DELETE",
                f"doctors/{doctor_id}",
                200
            )

def main():
    print("🏥 CLINIC FRONT DESK SYSTEM - API TESTING")
    print("="*60)
    
    tester = ClinicAPITester()
    
    # Test authentication first
    if not tester.test_login():
        print("❌ Authentication failed, stopping tests")
        return 1
    
    # Run all tests
    tester.test_doctors_crud()
    tester.test_queue_management()
    tester.test_appointments()
    tester.test_dashboard()
    
    # Clean up
    tester.cleanup_resources()
    
    # Print final results
    print("\n" + "="*60)
    print("📊 FINAL TEST RESULTS")
    print("="*60)
    print(f"Tests Run: {tester.tests_run}")
    print(f"Tests Passed: {tester.tests_passed}")
    print(f"Tests Failed: {tester.tests_run - tester.tests_passed}")
    print(f"Success Rate: {(tester.tests_passed/tester.tests_run)*100:.1f}%")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 ALL TESTS PASSED!")
        return 0
    else:
        print("⚠️  SOME TESTS FAILED")
        return 1

if __name__ == "__main__":
    sys.exit(main())