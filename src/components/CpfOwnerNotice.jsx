import React from "react";
import PropTypes from "prop-types";
import { capitalizeText } from "../utils/capitalizeText";
import { ownerNoticeText } from "../utils/cpfOwner";
import "../styles/CpfOwnerNotice.css";

// Shown right under the CPF field when the typed CPF belongs to someone else.
// Linking silently used to rename that person; now the attendant decides:
// the person really is this client ("Usar este cliente"), or a digit is wrong
// ("Corrigir CPF").
const CpfOwnerNotice = ({ owner, chosen = false, message = "", subject = "A OS", onUse, onFix, busy = false }) => {
  if (!owner) return null;
  const name = capitalizeText(owner.name || "").trim() || "esta pessoa";

  if (chosen) {
    return (
      <div className="cpf-owner-notice cpf-owner-notice--chosen" role="status">
        <p className="cpf-owner-notice__text">
          <i className="bi bi-person-check" aria-hidden="true"></i>{" "}
          {subject} será vinculada ao cadastro de <strong>{name}</strong>. O nome fica como está no
          cadastro; telefone, e-mail e endereço digitados só entram se o cadastro não tiver.
        </p>
        <div className="cpf-owner-notice__actions">
          <button type="button" className="cpf-owner-notice__btn cpf-owner-notice__btn--secondary" onClick={onFix}>
            Corrigir CPF
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="cpf-owner-notice" role="alert">
      <p className="cpf-owner-notice__text">
        <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>{" "}
        {message || ownerNoticeText(owner)}
      </p>
      <div className="cpf-owner-notice__actions">
        <button
          type="button"
          className="cpf-owner-notice__btn cpf-owner-notice__btn--primary"
          onClick={onUse}
          disabled={busy}
          aria-label={`Usar o cadastro de ${name}`}
        >
          {busy ? "Carregando..." : "Usar este cliente"}
        </button>
        <button type="button" className="cpf-owner-notice__btn cpf-owner-notice__btn--secondary" onClick={onFix}>
          Corrigir CPF
        </button>
      </div>
    </div>
  );
};

CpfOwnerNotice.propTypes = {
  owner: PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), name: PropTypes.string }),
  chosen: PropTypes.bool,
  message: PropTypes.string,
  subject: PropTypes.string,
  onUse: PropTypes.func,
  onFix: PropTypes.func,
  busy: PropTypes.bool,
};

export default CpfOwnerNotice;
