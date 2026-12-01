/**
 * The currency used in each region (ISO 3166-1 alpha-2 → ISO 4217), grouped by currency
 * to keep the table readable. Used only to pick a sensible default at sign-up;
 * people can change their currency in settings.
 */
// Kept compact on purpose: one entry per line would be ~250 lines of noise.
// prettier-ignore
export const REGIONS_BY_CURRENCY: Readonly<Record<string, readonly string[]>> = {
  USD: ["US", "AS", "BQ", "EC", "FM", "GU", "IO", "MH", "MP", "PR", "PW", "SV", "TC", "TL", "UM", "VG", "VI", "ZW"],
  EUR: ["AD", "AT", "AX", "BE", "BL", "CY", "DE", "EE", "ES", "FI", "FR", "GF", "GP", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MC", "ME", "MF", "MQ", "MT", "NL", "PM", "PT", "RE", "SI", "SK", "SM", "TF", "VA", "XK", "YT"],
  GBP: ["GB", "GG", "IM", "JE"],
  AUD: ["AU", "CC", "CX", "HM", "KI", "NF", "NR", "TV"],
  NZD: ["NZ", "CK", "NU", "PN", "TK"],
  CHF: ["CH", "LI"],
  XOF: ["BF", "BJ", "CI", "GW", "ML", "NE", "SN", "TG"],
  XAF: ["CF", "CG", "CM", "GA", "GQ", "TD"],
  XCD: ["AG", "AI", "DM", "GD", "KN", "LC", "MS", "VC"],
  XPF: ["NC", "PF", "WF"],
  DKK: ["DK", "FO", "GL"],
  NOK: ["NO", "BV", "SJ"],
  INR: ["IN", "BT"],
  MAD: ["MA", "EH"],
  ILS: ["IL", "PS"],
  ANG: ["CW", "SX"],
  ZAR: ["ZA"], AED: ["AE"], AFN: ["AF"], ALL: ["AL"], AMD: ["AM"], AOA: ["AO"],
  ARS: ["AR"], AWG: ["AW"], AZN: ["AZ"], BAM: ["BA"], BBD: ["BB"], BDT: ["BD"],
  BGN: ["BG"], BHD: ["BH"], BIF: ["BI"], BMD: ["BM"], BND: ["BN"], BOB: ["BO"],
  BRL: ["BR"], BSD: ["BS"], BWP: ["BW"], BYN: ["BY"], BZD: ["BZ"], CAD: ["CA"],
  CDF: ["CD"], CLP: ["CL"], CNY: ["CN"], COP: ["CO"], CRC: ["CR"], CUP: ["CU"],
  CVE: ["CV"], CZK: ["CZ"], DJF: ["DJ"], DOP: ["DO"], DZD: ["DZ"], EGP: ["EG"],
  ERN: ["ER"], ETB: ["ET"], FJD: ["FJ"], FKP: ["FK"], GEL: ["GE"], GHS: ["GH"],
  GIP: ["GI"], GMD: ["GM"], GNF: ["GN"], GTQ: ["GT"], GYD: ["GY"], HKD: ["HK"],
  HNL: ["HN"], HTG: ["HT"], HUF: ["HU"], IDR: ["ID"], IQD: ["IQ"], IRR: ["IR"],
  ISK: ["IS"], JMD: ["JM"], JOD: ["JO"], JPY: ["JP"], KES: ["KE"], KGS: ["KG"],
  KHR: ["KH"], KMF: ["KM"], KPW: ["KP"], KRW: ["KR"], KWD: ["KW"], KYD: ["KY"],
  KZT: ["KZ"], LAK: ["LA"], LBP: ["LB"], LKR: ["LK"], LRD: ["LR"], LSL: ["LS"],
  LYD: ["LY"], MDL: ["MD"], MGA: ["MG"], MKD: ["MK"], MMK: ["MM"], MNT: ["MN"],
  MOP: ["MO"], MRU: ["MR"], MUR: ["MU"], MVR: ["MV"], MWK: ["MW"], MXN: ["MX"],
  MYR: ["MY"], MZN: ["MZ"], NAD: ["NA"], NGN: ["NG"], NIO: ["NI"], NPR: ["NP"],
  OMR: ["OM"], PAB: ["PA"], PEN: ["PE"], PGK: ["PG"], PHP: ["PH"], PKR: ["PK"],
  PLN: ["PL"], PYG: ["PY"], QAR: ["QA"], RON: ["RO"], RSD: ["RS"], RUB: ["RU"],
  RWF: ["RW"], SAR: ["SA"], SBD: ["SB"], SCR: ["SC"], SDG: ["SD"], SEK: ["SE"],
  SGD: ["SG"], SHP: ["SH"], SLE: ["SL"], SOS: ["SO"], SRD: ["SR"], SSP: ["SS"],
  STN: ["ST"], SYP: ["SY"], SZL: ["SZ"], THB: ["TH"], TJS: ["TJ"], TMT: ["TM"],
  TND: ["TN"], TOP: ["TO"], TRY: ["TR"], TTD: ["TT"], TWD: ["TW"], TZS: ["TZ"],
  UAH: ["UA"], UGX: ["UG"], UYU: ["UY"], UZS: ["UZ"], VES: ["VE"], VND: ["VN"],
  VUV: ["VU"], WST: ["WS"], YER: ["YE"], ZMW: ["ZM"],
};

export const CURRENCY_BY_REGION: ReadonlyMap<string, string> = new Map(
  Object.entries(REGIONS_BY_CURRENCY).flatMap(([currency, regions]) =>
    regions.map((region) => [region, currency] as const),
  ),
);
