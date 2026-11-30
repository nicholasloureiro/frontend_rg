import { Link } from "react-router-dom";
import Header from "./Header";
import "../styles/AdminPages.css";

// Shown instead of an admin page when someone without the role opens its URL
// directly (old bookmark, shared link). Says who can, and offers a way out.
const AccessRestricted = ({ title, who = "o administrador" }) => (
  <div className="adm">
    <Header nomeHeader={title} />
    <div className="adm-page">
      <section className="adm-card adm-empty" role="status">
        <i className="bi bi-lock" aria-hidden="true" />
        <h2 className="adm-empty-title">Acesso restrito</h2>
        <p>Só {who} pode abrir {title ? `"${title}"` : "esta tela"}.</p>
        <Link to="/dashboard" className="adm-btn adm-btn-secondary">
          Voltar ao Painel
        </Link>
      </section>
    </div>
  </div>
);

export default AccessRestricted;
