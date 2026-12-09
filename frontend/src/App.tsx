import { MotionConfig } from "framer-motion";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { ResumeProvider } from "./context/ResumeContext";
import { ToastProvider } from "./context/ToastContext";
import { AIAssistantPage } from "./pages/AIAssistantPage";
import { DashboardPage } from "./pages/DashboardPage";
import { EducationPage } from "./pages/EducationPage";
import { GoogleCallbackPage } from "./pages/GoogleCallbackPage";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { MyDetailsPage } from "./pages/MyDetailsPage";
import { PreviewPage } from "./pages/PreviewPage";
import { ProjectsSkillsPage } from "./pages/ProjectsSkillsPage";
import { SavedVersionsPage } from "./pages/SavedVersionsPage";
import { SignupPage } from "./pages/SignupPage";

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <ResumeProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
              <Route element={<AppShell />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/details" element={<MyDetailsPage />} />
                <Route path="/education" element={<EducationPage />} />
                <Route path="/projects-skills" element={<ProjectsSkillsPage />} />
                <Route path="/ai-assistant" element={<AIAssistantPage />} />
                <Route path="/preview" element={<PreviewPage />} />
                <Route path="/saved-versions" element={<SavedVersionsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ResumeProvider>
      </ToastProvider>
    </MotionConfig>
  );
}

export default App;
