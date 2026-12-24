import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './routes/ProtectedRoute';

import StudentLayout from './layouts/StudentLayout';
import AdminLayout from './layouts/AdminLayout';

import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ProfilePage from './pages/ProfilePage';
import CoursesPage from './pages/CoursesPage';
import CourseDetailsPage from './pages/CourseDetailsPage';

import StudentDashboard from './pages/student/StudentDashboard';
import MyGroup from './pages/student/MyGroup';
import BrowseAssignments from './pages/student/BrowseAssignments';
import AssignmentDetails from './pages/student/AssignmentDetails';
import SubmissionHistory from './pages/student/SubmissionHistory';

import AdminDashboard from './pages/admin/AdminDashboard';
import ManageAssignments from './pages/admin/ManageAssignments';
import AssignmentFormPage from './pages/admin/AssignmentFormPage';
import AssignmentMonitoring from './pages/admin/AssignmentMonitoring';
import ManageGroups from './pages/admin/ManageGroups';
import ManageStudents from './pages/admin/ManageStudents';
import Analytics from './pages/admin/Analytics';

function HomeRedirect() {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/student'} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Student routes */}
            <Route
              path="/student"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<StudentDashboard />} />
              <Route path="courses" element={<CoursesPage />} />
              <Route path="courses/:id" element={<CourseDetailsPage />} />
              <Route path="group" element={<MyGroup />} />
              <Route path="assignments" element={<BrowseAssignments />} />
              <Route path="assignments/:id" element={<AssignmentDetails />} />
              <Route path="submissions" element={<SubmissionHistory />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>

            {/* Admin / Professor routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminDashboard />} />
              <Route path="courses" element={<CoursesPage />} />
              <Route path="courses/:id" element={<CourseDetailsPage />} />
              <Route path="assignments" element={<ManageAssignments />} />
              <Route path="assignments/new" element={<AssignmentFormPage />} />
              <Route path="assignments/:id/edit" element={<AssignmentFormPage />} />
              <Route path="monitoring" element={<AssignmentMonitoring />} />
              <Route path="groups" element={<ManageGroups />} />
              <Route path="students" element={<ManageStudents />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>

            {/* Catch-all fallback */}
            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
