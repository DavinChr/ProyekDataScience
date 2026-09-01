// Komponen akar aplikasi (App.jsx) yang mengatur routing halaman, proteksi rute, dan kontainer notifikasi toast

import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import AdminDashboard from "./pages/AdminDashboard";
import LoginPage from "./pages/LoginPage";
import NotFound from "./pages/NotFound";
import ProtectedRoute from "./components/ProtectedRoute";
import ToastContainer from "./components/ToastNotification";
import { useDataWarehouse } from "./context/DataWarehouse";

function AppContent() {
  const { toasts, removeToast } = useDataWarehouse();

  return (
    <>
      {/* Notification Container */}
      <ToastContainer toasts={toasts} onRemove={removeToast} />

      {/* App Navigation Route */}
      <Router>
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
          
          {/* Page 404 */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Router>
    </>
  );
}

function App() {
  return <AppContent />;
}

export default App;