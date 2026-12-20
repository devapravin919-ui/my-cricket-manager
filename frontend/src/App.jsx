import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { PwaProvider } from './context/PwaContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';

import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import ChangePassword from './pages/ChangePassword';
import UserManagement from './pages/UserManagement';
import Players from './pages/Players';
import Teams from './pages/Teams';
import CreateMatch from './pages/CreateMatch';
import ScoreCalculator from './pages/ScoreCalculator';
import MatchHistory from './pages/MatchHistory';
import Statistics from './pages/Statistics';
import Settings from './pages/Settings';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <PwaProvider>
          <AuthProvider>
            <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />

            {/* Authenticated Routes */}
            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Dashboard />} />
              <Route path="/profile" element={<Profile />} />
              <Route
                path="/edit-profile"
                element={
                  <ProtectedRoute roles={['Admin']}>
                    <Profile defaultTab="edit" />
                  </ProtectedRoute>
                }
              />
              <Route path="/change-password" element={<ChangePassword />} />
              <Route
                path="/users"
                element={
                  <ProtectedRoute roles={['Admin']}>
                    <UserManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/roles"
                element={
                  <ProtectedRoute roles={['Admin']}>
                    <UserManagement />
                  </ProtectedRoute>
                }
              />
              <Route path="/players" element={<Players />} />
              <Route path="/teams" element={<Teams />} />
              <Route
                path="/create-match"
                element={
                  <ProtectedRoute roles={['Admin']}>
                    <CreateMatch />
                  </ProtectedRoute>
                }
              />
              <Route path="/score-calculator" element={<ScoreCalculator />} />
              <Route path="/match-history" element={<MatchHistory />} />
              <Route path="/statistics" element={<Statistics />} />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute roles={['Admin']}>
                    <Settings />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
          </AuthProvider>
        </PwaProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
