// Fonction pour décoder le JWT sans bibliothèque externe
export function decodeToken(token) {
  if (!token) return null;
  
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    
    const payload = parts[1];
    const decoded = JSON.parse(atob(payload));
    return decoded;
  } catch (error) {
    console.error('Erreur lors du décodage du token:', error);
    return null;
  }
}

// Fonction pour obtenir le rôle de l'utilisateur connecté
export function getUserRole() {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token');
  if (!token) return null;
  
  const decoded = decodeToken(token);
  return decoded?.role || null;
}

// Fonction pour vérifier si l'utilisateur a un rôle spécifique
export function hasRole(role) {
  const userRole = getUserRole();
  return userRole === role;
}

// Fonction pour vérifier si l'utilisateur peut modifier des données
export function canEdit() {
  const role = getUserRole();
  return role !== 'REPORTING';
}
