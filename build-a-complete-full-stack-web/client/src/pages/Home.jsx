import { Link } from 'react-router-dom';
import { ArrowRight, PackagePlus, Search } from 'lucide-react';

export default function Home() {
  return <section className="container start-page">
    <div className="start-heading">
      <div className="eyebrow"><span className="pulse"/> CMRIT CAMPUS LOST & FOUND</div>
      <h1>What do you need today?</h1>
      <p>Choose an option to get started. Your campus community is here to help.</p>
    </div>
    <div className="start-options">
      <Link to="/post?type=FOUND" className="start-option start-option-found">
        <span className="start-option-icon"><PackagePlus size={27}/></span>
        <span className="start-option-kicker">FOUND AN ITEM?</span>
        <h2>Post it</h2>
        <p>Share what you found so its owner can claim it safely.</p>
        <span className="start-option-link">Post a found item <ArrowRight size={17}/></span>
      </Link>
      <Link to="/browse" className="start-option start-option-lost">
        <span className="start-option-icon"><Search size={28}/></span>
        <span className="start-option-kicker">LOST AN ITEM?</span>
        <h2>Find it</h2>
        <p>Search the campus listings and check the latest finds.</p>
        <span className="start-option-link">Find my item <ArrowRight size={17}/></span>
      </Link>
    </div>
    <p className="start-note">Only students and staff using <strong>@cmrit.ac.in</strong> can join CampusFind.</p>
  </section>;
}
