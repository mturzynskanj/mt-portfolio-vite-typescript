import {
  getAuth,
  // createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";

import { ISignIn } from "../types";

const auth = getAuth();

export const signIn = ({ email, password }: ISignIn) => {
  signInWithEmailAndPassword(auth, email, password)
    .then((userCredential) => {
      const user = userCredential.user;
      return user;
    })
    .catch((error) => {
      return error;
    });
};

// export const createAccount = ({ auth, email, password }: ICreateAccout) => {
//   createUserWithEmailAndPassword(auth, email, password)
//     .then((userCredential) => {
//       const user = userCredential.user;
//       console.log("account created for user", user);
//     })
//     .catch((error) => {
//       return error;
//     });
// };
