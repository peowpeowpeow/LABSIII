import React from 'react'
import { Routes, Route } from 'react-router-dom'
import { AuthProvider, PrivateRoute, Login } from './Auth'
import { Layout, Home, About, NotFound } from './Pages'
import { Catalog, Donor, Dashboard } from './Donors'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Общая шапка остаётся при переходах между страницами. */}
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="donors" element={<Catalog />} />
          {/* Динамический сегмент читается в Donor через useParams. */}
          <Route path="donors/:id" element={<Donor />} />
          <Route path="about" element={<About />} />
          <Route path="login" element={<Login />} />
          {/* PrivateRoute проверяет вход до показа кабинета. */}
          <Route element={<PrivateRoute />}>
            <Route path="dashboard" element={<Dashboard />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
