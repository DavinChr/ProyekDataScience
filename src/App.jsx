// Komponen akar aplikasi (App.jsx) yang mengatur routing halaman, proteksi rute, dan kontainer notifikasi toast

import React, { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import ProtectedRoute from "./components/ProtectedRoute";
import ToastContainer from "./components/ToastNotification";
import { useDataWarehouse } from "./context/DataWarehouse";

// Lazy loading halaman-halaman sekunder agar bundle awal lebih ringan
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const ApiDocumentationPage = lazy(() => import("./pages/ApiDocumentationPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
import NotFound from "./pages/NotFound";
import ErrorBoundary from "./components/ErrorBoundary";

// Komponen loading fallback sederhana saat halaman lazy sedang diunduh
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center" style={{ background: '#071E49' }}>
    <div className="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin"></div>
  </div>
);

function AppContent() {
  const { toasts, removeToast } = useDataWarehouse();

  return (
    <>
      {/* Notification Container */}
      <ToastContainer toasts={toasts} onRemove={removeToast} />

      {/* App Navigation Route */}
      <Router>
        <Suspense fallback={<PageLoader />}>
          <ErrorBoundary label="Aplikasi">
            <Routes>
              {/* Public Home Page */}
              <Route path="/" element={<Home />} />
              
              {/* Login Page */}
              <Route path="/dapur-admin" element={<LoginPage />} />
              
              {/* Page Admin (Terproteksi RBAC) */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Halaman Dokumentasi OpenAPI (Terproteksi RBAC: hanya Admin & Super Admin) */}
              <Route
                path="/API-documentation"
                element={
                  <ProtectedRoute allowedRoles={['Admin', 'Super Admin']}>
                    <ApiDocumentationPage />
                  </ProtectedRoute>
                }
              />
              
              {/* Page 404 */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </ErrorBoundary>
        </Suspense>
      </Router>
    </>
  );
}

function App() {
  return <AppContent />;
}

export default App;