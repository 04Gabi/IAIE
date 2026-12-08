import { Link } from "react-router-dom";
import logoPata from "../assets/home/logo-pata.svg";
import logoPataPequena from "../assets/home/logo-pata-pequena.svg";
import logoPataBranca from "../assets/home/logo-pata-branca.svg";
import logoPataBrancaMedia from "../assets/home/logo-pata-branca-media.svg";
import "./Logo.css";

// grande: cabeçalho do site · pequeno: início de sessão · claro: rodapé · lateral: barra da gestão
const PATAS = { grande: logoPata, pequeno: logoPataPequena, claro: logoPataBranca, lateral: logoPataBrancaMedia };

export default function Logo({ variante = "grande" }) {
  return (
    <Link to="/" className={`logo logo--${variante}`} aria-label="TuttiPet – página inicial">
      <span className="logo__texto">TuttiPet</span>
      <img src={PATAS[variante]} alt="" className="logo__pata" />
    </Link>
  );
}
