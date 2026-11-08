// Komponen akar aplikasi (App.jsx) yang mengatur routing halaman, proteksi rute, dan kontainer notifikasi toast

import React, { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import ProtectedRoute from "./components/ProtectedRoute";
import ToastContainer from "./components/ToastNotification";
import { useDataWarehouse } from "./context/DataWarehouse";
import { API_BASE } from "./api/apiClient";

// Lazy loading halaman-halaman sekunder agar bundle awal lebih ringan
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const NotFound = lazy(() => import("./pages/NotFound"));
import ErrorBoundary from "./components/ErrorBoundary";

// Komponen loading fallback sederhana saat halaman lazy sedang diunduh
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center" style={{ background: '#071E49' }}>
    <div className="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin"></div>
  </div>
);

// Redirect rute /docs ke portal Swagger UI
const DocsRedirect = () => {
  React.useEffect(() => {
    window.location.replace(`${API_BASE}/v1/integration/docs`);
  }, []);
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#071E49', color: '#fff' }}>
      <div className="text-center space-y-3">
        <div className="w-8 h-8 border-3 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-sm font-medium">Membuka Dokumentasi API...</p>
      </div>
    </div>
  );
};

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
              
              {/* API Documentation Redirect */}
              <Route path="/docs" element={<DocsRedirect />} />
              <Route path="/api-docs" element={<DocsRedirect />} />
              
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