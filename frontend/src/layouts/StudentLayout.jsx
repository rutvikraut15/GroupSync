import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, BookOpen, History, UserCircle, GraduationCap } from 'lucide-react';
import Sidebar from '../components/layout/Sidebar';
import Navbar from '../components/layout/Navbar';

const STUDENT_NAV_ITEMS = [
  { to: '/student', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/student/courses', label: 'Courses', icon: GraduationCap },
  { to: '/student/group', label: 'My Group', icon: Users },
  { to: '/student/assignments', label: 'Assignments', icon: BookOpen },
  { to: '/student/submissions', label: 'Submission History', icon: History },
  { to: '/student/profile', label: 'Profile', icon: UserCircle },
];

const getPageTitle = (pathname) => {
  if (pathname === '/student') return 'Student Dashboard';
  if (pathname.startsWith('/student/courses/')) return 'Course Details';
  if (pathname.startsWith('/student/courses')) return 'Enrolled Courses';
  if (pathname.startsWith('/student/group')) return 'My Group';
  if (pathname.startsWith('/student/assignments/')) return 'Assignment Details';
  if (pathname.startsWith('/student/assignments')) return 'Browse Assignments';
  if (pathname.startsWith('/student/submissions')) return 'Submission History';
  if (pathname.startsWith('/student/profile')) return 'My Profile';
  return 'GroupSync';
};

export default function StudentLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar
        items={STUDENT_NAV_ITEMS}
        roleLabel="Student Portal"
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <div className="flex min-h-screen flex-col lg:pl-64">
        <Navbar
          onMenuClick={() => setSidebarOpen(true)}
          title={getPageTitle(location.pathname)}
          profilePath="/student/profile"
        />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
