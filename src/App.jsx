import { HashRouter as Router, Routes, Route } from "react-router-dom"; // Gunakan HashRouter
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
      {/* Global Toast Notifications */}
      <ToastContainer toasts={toasts} onRemove={removeToast} />

      <Router>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/dapur-admin" element={<LoginPage />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          {/* Catch-all 404 Route */}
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