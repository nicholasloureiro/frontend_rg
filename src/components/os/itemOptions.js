import {
  PALETO_NUMEROS,
  CAMISA_NUMEROS,
  CALCA_NUMEROS,
  MANGA_MEDIDAS,
  CALCA_CINTURA,
  CALCA_PERNA,
  CALCA_AJUSTE_COS,
  CALCA_AJUSTE_COMPRIMENTO,
  CINTO_COMPRIMENTO,
  SAPATO_NUMEROS,
  withPlaceholder,
} from "../../utils/osSizes";

export const PALETO_OPTIONS = withPlaceholder(PALETO_NUMEROS, "Selecione o número");
export const CAMISA_OPTIONS = withPlaceholder(CAMISA_NUMEROS, "Selecione o número");
export const CALCA_OPTIONS = withPlaceholder(CALCA_NUMEROS, "Selecione o número");
export const MANGA_OPTIONS = withPlaceholder(MANGA_MEDIDAS, "Selecione a medida da manga");
export const CINTURA_OPTIONS = withPlaceholder(CALCA_CINTURA, "Selecione o cós");
export const PERNA_OPTIONS = withPlaceholder(CALCA_PERNA, "Selecione o comprimento");
export const AJUSTE_COS_OPTIONS = withPlaceholder(CALCA_AJUSTE_COS, "Selecione o ajuste");
export const AJUSTE_COMPRIMENTO_OPTIONS = withPlaceholder(
  CALCA_AJUSTE_COMPRIMENTO,
  "Selecione o ajuste"
);
export const CINTO_OPTIONS = withPlaceholder(CINTO_COMPRIMENTO, "Selecione o comprimento");
export const SAPATO_OPTIONS = withPlaceholder(SAPATO_NUMEROS, "Selecione o número");
