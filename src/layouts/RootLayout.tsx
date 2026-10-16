import Navigation from "../components/Navigation";
import { Outlet } from "react-router-dom";
import Footer from "../components/Footer";
import AskPanel from "../components/AskPanel/AskPanel";

export default function RootLayout() {
  return (
    <>
      <div className="wrapper">
        <Navigation />
        <Outlet />
      </div>
      <Footer />
      {/* Mounted here rather than in App.tsx so it sits inside the router and
          its citations can be <Link>s. Fixed-position, so it rides above every
          page without affecting layout. */}
      <AskPanel />
    </>
  );
}
