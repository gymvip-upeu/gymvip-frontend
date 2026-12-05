import { useApplicationServices } from '../contexts/ApplicationContext.jsx';
import React, { useLayoutEffect } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';


// Bind before child effects issue requests; remount discards previous workspace state.
export default function OperationalRequestBoundary({ scope, children }) {
  const { setOperationalRequestScope } = useApplicationServices().session;

  const { token } = useAuth();
  const organizationId = scope?.organizationId || '';
  const branchId = scope?.branchId || '';
  useLayoutEffect(() => setOperationalRequestScope(token, { organizationId, branchId }),
    [token, organizationId, branchId]);
  return <React.Fragment key={`${token || 'guest'}:${organizationId}:${branchId}`}>{children}</React.Fragment>;
}
