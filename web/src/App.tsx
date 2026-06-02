import { Route, Routes } from "react-router-dom";
import { ToastProvider } from "./components/ToastContext.tsx";
import { LoginPage } from "./features/auth/LoginPage.tsx";
import { RegisterPage } from "./features/auth/RegisterPage.tsx";
import { RedirectIfAuthed } from "./features/auth/RedirectIfAuthed.tsx";
import { RequireAuth } from "./features/auth/RequireAuth.tsx";
import { TaskListPage } from "./features/tasks/TaskListPage.tsx";

export function App() {
  return (
    <ToastProvider>
      <Routes>
      <Route
        path="/login"
        element={
          <RedirectIfAuthed>
            <LoginPage />
          </RedirectIfAuthed>
        }
      />
      <Route
        path="/register"
        element={
          <RedirectIfAuthed>
            <RegisterPage />
          </RedirectIfAuthed>
        }
      />
      <Route
        path="/"
        element={
          <RequireAuth>
            <TaskListPage />
          </RequireAuth>
        }
      />
      </Routes>
    </ToastProvider>
  );
}
