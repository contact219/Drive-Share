import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { useEffect } from "react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import { InstallBanner } from "./components/InstallApp";
import { useAppManifest } from "./lib/install";
import AdminLayout from "./components/AdminLayout";
import RequireAdmin from "./components/RequireAdmin";
import Home from "./views/Home";
import Browse from "./views/Browse";
import VehicleDetail from "./views/VehicleDetail";
import Login from "./views/Login";
import Host from "./views/Host";
import HostDashboard from "./views/HostDashboard";
import HostBookings from "./views/HostBookings";
import AddListing from "./views/AddListing";
import Trips from "./views/Trips";
import Profile from "./views/Profile";
import Favorites from "./views/Favorites";
import Conversations from "./views/Conversations";
import Messages from "./views/Messages";
import Checkout from "./views/Checkout";
import Support from "./views/Support";
import Notifications from "./views/Notifications";
import ForgotPassword from "./views/ForgotPassword";
import ResetPassword from "./views/ResetPassword";
import RequireAuth from "./components/RequireAuth";
import AdminDashboard from "./views/admin/Dashboard";
import AdminUsers from "./views/admin/Users";
import AdminVehicles from "./views/admin/Vehicles";
import AdminTrips from "./views/admin/Trips";
import AdminVerifications from "./views/admin/Verifications";
import AdminPayments from "./views/admin/Payments";
import AdminDocuments from "./views/admin/Documents";
import AdminConfig from "./views/admin/Config";
import AdminAuditLog from "./views/admin/AuditLog";
import AdminSupport from "./views/admin/Support";
import AdminServiceAreas from "./views/admin/ServiceAreas";
import AdminClaims from "./views/admin/Claims";
import AdminReports from "./views/admin/Reports";
import AdminPromoCodes from "./views/admin/PromoCodes";
import AdminSecurity from "./views/admin/Security";
import Handover from "./views/Handover";
import Claim from "./views/Claim";
import City, { Locations } from "./views/City";
import CarsForSale, { CarForSale } from "./views/CarsForSale";
import AdminSales from "./views/admin/Sales";
import Help from "./views/Help";

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function PublicLayout({ children }: { children: React.ReactNode }) {
  useAppManifest("rider");
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <InstallBanner />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollTop />
      <Routes>
        {/* Admin panel — full-screen, own layout, no public nav */}
        <Route path="/admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
          <Route index element={<AdminDashboard />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="vehicles" element={<AdminVehicles />} />
          <Route path="trips" element={<AdminTrips />} />
          <Route path="verifications" element={<AdminVerifications />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="documents" element={<AdminDocuments />} />
          <Route path="config" element={<AdminConfig />} />
          <Route path="audit-log" element={<AdminAuditLog />} />
          <Route path="support" element={<AdminSupport />} />
          <Route path="service-areas" element={<AdminServiceAreas />} />
          <Route path="claims" element={<AdminClaims />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="promo-codes" element={<AdminPromoCodes />} />
          <Route path="security" element={<AdminSecurity />} />
          <Route path="sales" element={<AdminSales />} />
          <Route path="help" element={<Help adminView />} />
        </Route>

        {/* Public + auth routes */}
        <Route path="*" element={
          <PublicLayout>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/cars" element={<Browse />} />
              <Route path="/cars/in/:slug" element={<City />} />
              <Route path="/locations" element={<Locations />} />
              <Route path="/cars/:id" element={<VehicleDetail />} />
              <Route path="/cars-for-sale" element={<CarsForSale />} />
              <Route path="/cars-for-sale/:id" element={<CarForSale />} />
              <Route path="/checkout/:vehicleId" element={<RequireAuth><Checkout /></RequireAuth>} />
              <Route path="/host" element={<Host />} />
              <Route path="/host/dashboard" element={<RequireAuth><HostDashboard /></RequireAuth>} />
              <Route path="/host/new" element={<RequireAuth><AddListing /></RequireAuth>} />
              <Route path="/host/bookings" element={<RequireAuth><HostBookings /></RequireAuth>} />
              <Route path="/trips" element={<RequireAuth><Trips /></RequireAuth>} />
              <Route path="/trips/:id/handover" element={<RequireAuth><Handover /></RequireAuth>} />
              <Route path="/claims/:id" element={<RequireAuth><Claim /></RequireAuth>} />
              <Route path="/favorites" element={<RequireAuth><Favorites /></RequireAuth>} />
              <Route path="/messages" element={<RequireAuth><Conversations /></RequireAuth>} />
              <Route path="/messages/:id" element={<RequireAuth><Messages /></RequireAuth>} />
              <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
              <Route path="/login" element={<Login />} />
              <Route path="/support" element={<Support />} />
              <Route path="/help" element={<Help />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </PublicLayout>
        } />
      </Routes>
    </BrowserRouter>
  );
}
