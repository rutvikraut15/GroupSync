import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  ClipboardCheck,
  Users,
  GraduationCap,
  BarChart3,
  UserCircle,
  BookOpen,
} from 'lucide-react';
import Sidebar from '../components/layout/Sidebar';
import Navbar from '../components/layout/Navbar';

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/courses', label: 'Courses', icon: BookOpen },
  { to: '/admin/assignments', label: 'Manage Assignments', icon: FileText, end: true },
  { to: '/admin/assignments/new', label: 'Create Assignment', icon: PlusCircle },
  { to: '/admin/monitoring', label: 'Assignment Monitoring', icon: ClipboardCheck },
  { to: '/admin/groups', label: 'Manage Groups', icon: Users },
  { to: '/admin/students', label: 'Manage Students', icon: GraduationCap },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/profile', label: 'Profile', icon: UserCircle },
];

const getAdminTitle = (pathname) => {
  if (pathname === '/admin') return 'Admin Dashboard';
  if (pathname.startsWith('/admin/courses/')) return 'Course Details';
  if (pathname.startsWith('/admin/courses')) return 'My Courses';
  if (pathname === '/admin/assignments/new') return 'Create Assignment';
  if (pathname.includes('/edit')) return 'Edit Assignment';
  if (pathname.startsWith('/admin/assignments')) return 'Manage Assignments';
  if (pathname.startsWith('/admin/monitoring')) return 'Assignment Monitoring';
  if (pathname.startsWith('/admin/groups')) return 'Manage Groups';
  if (pathname.startsWith('/admin/students')) return 'Manage Students';
  if (pathname.startsWith('/admin/analytics')) return 'Analytics & Reports';
  if (pathname.startsWith('/admin/profile')) return 'Professor Profile';
  return 'GroupSync Admin';
};

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar
        items={ADMIN_NAV_ITEMS}
        roleLabel="Professor / Admin"
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <div className="flex min-h-screen flex-col lg:pl-64">
        <Navbar
          onMenuClick={() => setSidebarOpen(true)}
          title={getAdminTitle(location.pathname)}
          profilePath="/admin/profile"
        />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
