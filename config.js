/* CONFIGURACIÓN. Conexión con Firebase y los mails de los socios.
   Los dos socios usan la misma cuenta (rofacsistemas25@gmail.com). Cada uno elige su nombre en Config. */
window.CONFIG = {
  firebase: {
    apiKey: "AIzaSyBh8XyY443fks0BYNtfFI99GQQOU_ZIXKc",
    authDomain: "rofac-clientes.firebaseapp.com",
    projectId: "rofac-clientes",
    storageBucket: "rofac-clientes.firebasestorage.app",
    messagingSenderId: "348301663899",
    appId: "1:348301663899:web:c9a887cbc698349486303e"
  },
  // mails de los socios (los únicos que pueden entrar)
  socios: [
    { nombre: "Rodrigo", email: "rofacsistemas25@gmail.com" },
    { nombre: "Facundo", email: "rofacsistemas25@gmail.com" }
  ]
};
