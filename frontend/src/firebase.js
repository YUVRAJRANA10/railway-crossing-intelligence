// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyALWC7jNcBCmWd533hITSIuDO-dgK7kS7c",
  authDomain: "crosssense-1f487.firebaseapp.com",
  projectId: "crosssense-1f487",
  storageBucket: "crosssense-1f487.firebasestorage.app",
  messagingSenderId: "132924143499",
  appId: "1:132924143499:web:5b9a4f84e55ed33346a18e",
  measurementId: "G-12J45FGDX1"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export default app;