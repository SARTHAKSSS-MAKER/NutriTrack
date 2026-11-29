import { Link } from 'react-router-dom';

export default function Navbar() {
  return (
    <nav style={{ padding: "10px", background: "#f0f0f0" }}>
      <Link to="/" style={{ margin: "10px" }}>Home</Link>
      <Link to="/signup" style={{ margin: "10px" }}>Signup</Link>
      <Link to="/login" style={{ margin: "10px" }}>Login</Link>
      <Link to="/upload" style={{ margin: "10px" }}>Upload Food</Link>
      <Link to="/meals" style={{ margin: "10px" }}>Meals</Link>
    </nav>
  );
}