// Titik masuk utama aplikasi React (Entry Point) yang membungkus komponen App dengan Provider global

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import { DataWarehouseProvider } from "./context/DataWarehouse.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthProvider>
      <DataWarehouseProvider>
        <App />
      </DataWarehouseProvider>
    </AuthProvider>
  </StrictMode>,
);