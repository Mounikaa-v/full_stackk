import React, { useState, useEffect } from 'react';
import './App.css';
import axios from 'axios';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Badge } from './components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Textarea } from './components/ui/textarea';
import { toast } from './components/ui/use-toast';
import { Toaster } from './components/ui/toaster';
import { Users, UserPlus, Calendar, Clock, Activity, Plus, Edit, Trash2, Eye, Hospital, User } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [username, setUsername] = useState(localStorage.getItem('username'));
  const [loginData, setLoginData] = useState({ username: '', password: '' });
  const [registerData, setRegisterData] = useState({ username: '', password: '' });
  const [isLoginMode, setIsLoginMode] = useState(true);

  // Data states
  const [doctors, setDoctors] = useState([]);
  const [queue, setQueue] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [dashboardStats, setDashboardStats] = useState({});

  // Form states
  const [doctorForm, setDoctorForm] = useState({
    name: '', specialization: '', gender: '', location: '', start_time: '', end_time: '', available: true
  });
  const [queueForm, setQueueForm] = useState({
    patient_name: '', patient_contact: '', patient_age: ''
  });
  const [appointmentForm, setAppointmentForm] = useState({
    patient_name: '', patient_contact: '', patient_age: '', doctor_id: '', appointment_date: '', appointment_time: ''
  });

  // Dialog states
  const [isDoctorDialogOpen, setIsDoctorDialogOpen] = useState(false);
  const [isQueueDialogOpen, setIsQueueDialogOpen] = useState(false);
  const [isAppointmentDialogOpen, setIsAppointmentDialogOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);

  // API configuration
  const apiConfig = {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  };

  useEffect(() => {
    if (token) {
      setIsAuthenticated(true);
      fetchData();
    }
  }, [token]);

  const fetchData = async () => {
    try {
      await Promise.all([
        fetchDoctors(),
        fetchQueue(),
        fetchAppointments(),
        fetchDashboardStats()
      ]);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const fetchDoctors = async () => {
    try {
      const response = await axios.get(`${API}/doctors`, apiConfig);
      setDoctors(response.data);
    } catch (error) {
      console.error('Error fetching doctors:', error);
    }
  };

  const fetchQueue = async () => {
    try {
      const response = await axios.get(`${API}/queue`, apiConfig);
      setQueue(response.data);
    } catch (error) {
      console.error('Error fetching queue:', error);
    }
  };

  const fetchAppointments = async () => {
    try {
      const response = await axios.get(`${API}/appointments`, apiConfig);
      setAppointments(response.data);
    } catch (error) {
      console.error('Error fetching appointments:', error);
    }
  };

  const fetchDashboardStats = async () => {
    try {
      const response = await axios.get(`${API}/dashboard`, apiConfig);
      setDashboardStats(response.data);
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    try {
      const endpoint = isLoginMode ? 'login' : 'register';
      const data = isLoginMode ? loginData : registerData;
      
      const response = await axios.post(`${API}/${endpoint}`, data);
      
      setToken(response.data.access_token);
      setUsername(response.data.username);
      localStorage.setItem('token', response.data.access_token);
      localStorage.setItem('username', response.data.username);
      setIsAuthenticated(true);
      
      toast({
        title: "Success",
        description: `${isLoginMode ? 'Logged in' : 'Registered'} successfully!`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: error.response?.data?.detail || 'Authentication failed',
        variant: "destructive",
      });
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUsername(null);
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    setIsAuthenticated(false);
    setLoginData({ username: '', password: '' });
    setRegisterData({ username: '', password: '' });
  };

  const handleDoctorSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingDoctor) {
        await axios.put(`${API}/doctors/${editingDoctor.id}`, doctorForm, apiConfig);
        toast({ title: "Success", description: "Doctor updated successfully!" });
      } else {
        await axios.post(`${API}/doctors`, doctorForm, apiConfig);
        toast({ title: "Success", description: "Doctor added successfully!" });
      }
      
      setDoctorForm({ name: '', specialization: '', gender: '', location: '', start_time: '', end_time: '', available: true });
      setEditingDoctor(null);
      setIsDoctorDialogOpen(false);
      fetchDoctors();
    } catch (error) {
      toast({
        title: "Error",
        description: error.response?.data?.detail || 'Failed to save doctor',
        variant: "destructive",
      });
    }
  };

  const handleQueueSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/queue`, queueForm, apiConfig);
      setQueueForm({ patient_name: '', patient_contact: '', patient_age: '' });
      setIsQueueDialogOpen(false);
      fetchQueue();
      fetchDashboardStats();
      toast({ title: "Success", description: "Patient added to queue!" });
    } catch (error) {
      toast({
        title: "Error",
        description: error.response?.data?.detail || 'Failed to add to queue',
        variant: "destructive",
      });
    }
  };

  const handleAppointmentSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/appointments`, appointmentForm, apiConfig);
      setAppointmentForm({ patient_name: '', patient_contact: '', patient_age: '', doctor_id: '', appointment_date: '', appointment_time: '' });
      setIsAppointmentDialogOpen(false);
      fetchAppointments();
      fetchDashboardStats();
      toast({ title: "Success", description: "Appointment booked successfully!" });
    } catch (error) {
      toast({
        title: "Error",
        description: error.response?.data?.detail || 'Failed to book appointment',
        variant: "destructive",
      });
    }
  };

  const updateQueueStatus = async (queueId, status) => {
    try {
      await axios.put(`${API}/queue/${queueId}/status`, { status }, apiConfig);
      fetchQueue();
      fetchDashboardStats();
      toast({ title: "Success", description: "Queue status updated!" });
    } catch (error) {
      toast({
        title: "Error",
        description: 'Failed to update status',
        variant: "destructive",
      });
    }
  };

  const deleteDoctor = async (doctorId) => {
    try {
      await axios.delete(`${API}/doctors/${doctorId}`, apiConfig);
      fetchDoctors();
      toast({ title: "Success", description: "Doctor deleted successfully!" });
    } catch (error) {
      toast({
        title: "Error",
        description: 'Failed to delete doctor',
        variant: "destructive",
      });
    }
  };

  const cancelAppointment = async (appointmentId) => {
    try {
      await axios.delete(`${API}/appointments/${appointmentId}`, apiConfig);
      fetchAppointments();
      fetchDashboardStats();
      toast({ title: "Success", description: "Appointment cancelled!" });
    } catch (error) {
      toast({
        title: "Error",
        description: 'Failed to cancel appointment',
        variant: "destructive",
      });
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'waiting': return 'bg-yellow-100 text-yellow-800';
      case 'with_doctor': return 'bg-blue-100 text-blue-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'booked': return 'bg-blue-100 text-blue-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center mb-4">
              <Hospital className="w-6 h-6 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold">Clinic Front Desk</CardTitle>
            <CardDescription>
              {isLoginMode ? 'Sign in to your account' : 'Create a new account'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAuth} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  type="text"
                  value={isLoginMode ? loginData.username : registerData.username}
                  onChange={(e) => {
                    if (isLoginMode) {
                      setLoginData(prev => ({ ...prev, username: e.target.value }));
                    } else {
                      setRegisterData(prev => ({ ...prev, username: e.target.value }));
                    }
                  }}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={isLoginMode ? loginData.password : registerData.password}
                  onChange={(e) => {
                    if (isLoginMode) {
                      setLoginData(prev => ({ ...prev, password: e.target.value }));
                    } else {
                      setRegisterData(prev => ({ ...prev, password: e.target.value }));
                    }
                  }}
                  required
                />
              </div>
              <Button type="submit" className="w-full">
                {isLoginMode ? 'Sign In' : 'Register'}
              </Button>
            </form>
            <div className="mt-4 text-center">
              <Button
                variant="link"
                onClick={() => setIsLoginMode(!isLoginMode)}
                className="text-sm"
              >
                {isLoginMode ? 'Need an account? Register' : 'Already have an account? Sign In'}
              </Button>
            </div>
          </CardContent>
        </Card>
        <Toaster />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                <Hospital className="w-4 h-4 text-white" />
              </div>
              <h1 className="text-xl font-bold text-gray-900">Clinic Front Desk System</h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">Welcome, {username}</span>
              <Button variant="outline" onClick={handleLogout}>
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Dashboard Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <Users className="h-8 w-8 text-blue-500" />
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Total Doctors</p>
                  <p className="text-2xl font-bold text-gray-900">{dashboardStats.total_doctors || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <UserPlus className="h-8 w-8 text-green-500" />
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Total Patients</p>
                  <p className="text-2xl font-bold text-gray-900">{dashboardStats.total_patients || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <Clock className="h-8 w-8 text-yellow-500" />
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Queue Count</p>
                  <p className="text-2xl font-bold text-gray-900">{dashboardStats.queue_count || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <Calendar className="h-8 w-8 text-purple-500" />
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Today's Appointments</p>
                  <p className="text-2xl font-bold text-gray-900">{dashboardStats.today_appointments || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs defaultValue="queue" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="queue">Queue Management</TabsTrigger>
            <TabsTrigger value="appointments">Appointments</TabsTrigger>
            <TabsTrigger value="doctors">Doctors</TabsTrigger>
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          </TabsList>

          {/* Queue Management Tab */}
          <TabsContent value="queue" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">Queue Management</h2>
              <Dialog open={isQueueDialogOpen} onOpenChange={setIsQueueDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="w-4 h-4 mr-2" />
                    Add to Queue
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Patient to Queue</DialogTitle>
                    <DialogDescription>Enter patient details to add them to the waiting queue.</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleQueueSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="patient_name">Patient Name</Label>
                      <Input
                        id="patient_name"
                        value={queueForm.patient_name}
                        onChange={(e) => setQueueForm(prev => ({ ...prev, patient_name: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="patient_contact">Contact</Label>
                      <Input
                        id="patient_contact"
                        value={queueForm.patient_contact}
                        onChange={(e) => setQueueForm(prev => ({ ...prev, patient_contact: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="patient_age">Age (Optional)</Label>
                      <Input
                        id="patient_age"
                        type="number"
                        value={queueForm.patient_age}
                        onChange={(e) => setQueueForm(prev => ({ ...prev, patient_age: e.target.value }))}
                      />
                    </div>
                    <Button type="submit" className="w-full">Add to Queue</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid gap-4">
              {queue.map((entry) => (
                <Card key={entry.id}>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                          <span className="text-lg font-bold text-blue-600">#{entry.queue_number}</span>
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900">{entry.patient_name}</h3>
                          <p className="text-sm text-gray-600">Added: {new Date(entry.created_at).toLocaleString()}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge className={getStatusColor(entry.status)}>
                          {entry.status.replace('_', ' ').toUpperCase()}
                        </Badge>
                        <Select onValueChange={(value) => updateQueueStatus(entry.id, value)}>
                          <SelectTrigger className="w-32">
                            <SelectValue placeholder="Update Status" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="waiting">Waiting</SelectItem>
                            <SelectItem value="with_doctor">With Doctor</SelectItem>
                            <SelectItem value="completed">Completed</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Appointments Tab */}
          <TabsContent value="appointments" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">Appointments</h2>
              <Dialog open={isAppointmentDialogOpen} onOpenChange={setIsAppointmentDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Calendar className="w-4 h-4 mr-2" />
                    Book Appointment
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Book Appointment</DialogTitle>
                    <DialogDescription>Schedule a new appointment for a patient.</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleAppointmentSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="appointment_patient_name">Patient Name</Label>
                      <Input
                        id="appointment_patient_name"
                        value={appointmentForm.patient_name}
                        onChange={(e) => setAppointmentForm(prev => ({ ...prev, patient_name: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="appointment_patient_contact">Contact</Label>
                      <Input
                        id="appointment_patient_contact"
                        value={appointmentForm.patient_contact}
                        onChange={(e) => setAppointmentForm(prev => ({ ...prev, patient_contact: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="appointment_patient_age">Age (Optional)</Label>
                      <Input
                        id="appointment_patient_age"
                        type="number"
                        value={appointmentForm.patient_age}
                        onChange={(e) => setAppointmentForm(prev => ({ ...prev, patient_age: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="appointment_doctor">Doctor</Label>
                      <Select onValueChange={(value) => setAppointmentForm(prev => ({ ...prev, doctor_id: value }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a doctor" />
                        </SelectTrigger>
                        <SelectContent>
                          {doctors.filter(d => d.available).map((doctor) => (
                            <SelectItem key={doctor.id} value={doctor.id}>
                              Dr. {doctor.name} - {doctor.specialization}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="appointment_date">Date</Label>
                      <Input
                        id="appointment_date"
                        type="date"
                        value={appointmentForm.appointment_date}
                        onChange={(e) => setAppointmentForm(prev => ({ ...prev, appointment_date: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="appointment_time">Time</Label>
                      <Input
                        id="appointment_time"
                        type="time"
                        value={appointmentForm.appointment_time}
                        onChange={(e) => setAppointmentForm(prev => ({ ...prev, appointment_time: e.target.value }))}
                        required
                      />
                    </div>
                    <Button type="submit" className="w-full">Book Appointment</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid gap-4">
              {appointments.map((appointment) => (
                <Card key={appointment.id}>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold text-gray-900">{appointment.patient_name}</h3>
                        <p className="text-sm text-gray-600">Dr. {appointment.doctor_name}</p>
                        <p className="text-sm text-gray-600">
                          {appointment.appointment_date} at {appointment.appointment_time}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge className={getStatusColor(appointment.status)}>
                          {appointment.status.toUpperCase()}
                        </Badge>
                        {appointment.status !== 'cancelled' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => cancelAppointment(appointment.id)}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Doctors Tab */}
          <TabsContent value="doctors" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">Doctors</h2>
              <Dialog open={isDoctorDialogOpen} onOpenChange={setIsDoctorDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Doctor
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingDoctor ? 'Edit Doctor' : 'Add New Doctor'}</DialogTitle>
                    <DialogDescription>Enter doctor information and availability.</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleDoctorSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="doctor_name">Name</Label>
                      <Input
                        id="doctor_name"
                        value={doctorForm.name}
                        onChange={(e) => setDoctorForm(prev => ({ ...prev, name: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="specialization">Specialization</Label>
                      <Input
                        id="specialization"
                        value={doctorForm.specialization}
                        onChange={(e) => setDoctorForm(prev => ({ ...prev, specialization: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="gender">Gender</Label>
                      <Select onValueChange={(value) => setDoctorForm(prev => ({ ...prev, gender: value }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select gender" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Male">Male</SelectItem>
                          <SelectItem value="Female">Female</SelectItem>
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="location">Location</Label>
                      <Input
                        id="location"
                        value={doctorForm.location}
                        onChange={(e) => setDoctorForm(prev => ({ ...prev, location: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="start_time">Start Time</Label>
                        <Input
                          id="start_time"
                          type="time"
                          value={doctorForm.start_time}
                          onChange={(e) => setDoctorForm(prev => ({ ...prev, start_time: e.target.value }))}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="end_time">End Time</Label>
                        <Input
                          id="end_time"
                          type="time"
                          value={doctorForm.end_time}
                          onChange={(e) => setDoctorForm(prev => ({ ...prev, end_time: e.target.value }))}
                          required
                        />
                      </div>
                    </div>
                    <Button type="submit" className="w-full">
                      {editingDoctor ? 'Update Doctor' : 'Add Doctor'}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid gap-4">
              {doctors.map((doctor) => (
                <Card key={doctor.id}>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold text-gray-900">Dr. {doctor.name}</h3>
                        <p className="text-sm text-gray-600">{doctor.specialization}</p>
                        <p className="text-sm text-gray-600">{doctor.location}</p>
                        <p className="text-sm text-gray-600">
                          Available: {doctor.start_time} - {doctor.end_time}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge className={doctor.available ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                          {doctor.available ? 'Available' : 'Unavailable'}
                        </Badge>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingDoctor(doctor);
                            setDoctorForm(doctor);
                            setIsDoctorDialogOpen(true);
                          }}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => deleteDoctor(doctor.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Dashboard Tab */}
          <TabsContent value="dashboard" className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">Dashboard Overview</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Recent Queue Activity</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {queue.slice(0, 5).map((entry) => (
                      <div key={entry.id} className="flex items-center justify-between">
                        <span className="text-sm font-medium">#{entry.queue_number} - {entry.patient_name}</span>
                        <Badge className={getStatusColor(entry.status)} size="sm">
                          {entry.status.replace('_', ' ')}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader>
                  <CardTitle>Upcoming Appointments</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {appointments.filter(a => a.status === 'booked').slice(0, 5).map((appointment) => (
                      <div key={appointment.id} className="flex items-center justify-between">
                        <div>
                          <span className="text-sm font-medium">{appointment.patient_name}</span>
                          <p className="text-xs text-gray-600">Dr. {appointment.doctor_name}</p>
                        </div>
                        <span className="text-xs text-gray-600">
                          {appointment.appointment_date} {appointment.appointment_time}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
      <Toaster />
    </div>
  );
}

export default App;