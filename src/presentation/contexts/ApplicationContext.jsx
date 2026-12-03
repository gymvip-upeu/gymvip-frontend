import React, { createContext, useContext } from 'react';
const ApplicationContext = createContext(null);
export function ApplicationProvider({ services, children }) {
  if (!services) throw new Error('Faltan los casos de uso de la aplicación.');
  return <ApplicationContext.Provider value={services}>{children}</ApplicationContext.Provider>;
}
export function useApplicationServices() {
  const services = useContext(ApplicationContext);
  if (!services) throw new Error('La pantalla necesita ApplicationProvider.');
  return services;
}
