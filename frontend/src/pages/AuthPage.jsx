import React from 'react';
import AuthSwitch from '../components/ui/auth-switch';

export default function AuthPage({ initialMode }) {
  return <AuthSwitch initialMode={initialMode} />;
}
