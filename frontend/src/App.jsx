import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import { VerticalProvider } from "./vertical/VerticalContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import DayWork from "./pages/DayWork";
import Leads from "./pages/Leads";
import Pipeline from "./pages/Pipeline";
import Import from "./pages/Import";
import Products from "./pages/Products";
import Team from "./pages/Team";
import DailyReport from "./pages/DailyReport";
import MBBSGuide from "./pages/MBBSGuide";
import IndiaPlaybook from "./pages/IndiaPlaybook";
import Reports from "./pages/Reports";
import Invoices from "./pages/Invoices";
import Resumes from "./pages/Resumes";
import { MODULES_LIVE } from "./moduleFlags";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <ProtectedRoute>
                <VerticalProvider>
                  <Layout />
                </VerticalProvider>
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Dashboard />} />
            <Route path="/my-day" element={<DayWork />} />
            <Route path="/leads" element={<Leads />} />
            <Route path="/pipeline" element={<Pipeline />} />
            <Route path="/mbbs-guide" element={<MBBSGuide />} />
            <Route path="/india-playbook" element={<IndiaPlaybook />} />
            <Route
              path="/products"
              element={
                <ProtectedRoute adminOnly>
                  <Products />
                </ProtectedRoute>
              }
            />
            <Route
              path="/import"
              element={
                <ProtectedRoute adminOnly>
                  <Import />
                </ProtectedRoute>
              }
            />
            <Route
              path="/team"
              element={
                <ProtectedRoute adminOnly>
                  <Team />
                </ProtectedRoute>
              }
            />
            <Route
              path="/daily-report"
              element={
                <ProtectedRoute adminOnly>
                  <DailyReport />
                </ProtectedRoute>
              }
            />
            {MODULES_LIVE.reports && (
              <Route
                path="/reports"
                element={
                  <ProtectedRoute module="reports">
                    <Reports />
                  </ProtectedRoute>
                }
              />
            )}
            {MODULES_LIVE.accounts && (
              <Route
                path="/invoices"
                element={
                  <ProtectedRoute module="accounts">
                    <Invoices />
                  </ProtectedRoute>
                }
              />
            )}
            {MODULES_LIVE.resumes && (
              <Route
                path="/resumes"
                element={
                  <ProtectedRoute module="resumes">
                    <Resumes />
                  </ProtectedRoute>
                }
              />
            )}
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
