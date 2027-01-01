import * as FLAGS from 'country-flag-icons/string/3x2';

/** Country name (as written in the elections calendar) → ISO 3166 two-letter code. */
const ISO: Record<string, string> = {
  Andorra: 'AD', Angola: 'AO', Argentina: 'AR', Bahrain: 'BH', Burundi: 'BI', 'Cabo Verde': 'CV', Cameroon: 'CM',
  'El Salvador': 'SV', 'Equatorial Guinea': 'GQ', Estonia: 'EE', Fiji: 'FJ', Finland: 'FI', France: 'FR', Greece: 'GR',
  Guatemala: 'GT', Haiti: 'HT', Italy: 'IT', Kenya: 'KE', Kyrgyzstan: 'KG', Lesotho: 'LS', Libya: 'LY', Madagascar: 'MG',
  'Marshall Islands': 'MH', Mexico: 'MX', Micronesia: 'FM', Mongolia: 'MN', Montenegro: 'ME', Nigeria: 'NG',
  'Papua New Guinea': 'PG', Poland: 'PL', 'Republic of the Congo': 'CG', Serbia: 'RS', Slovakia: 'SK', Slovenia: 'SI',
  Somalia: 'SO', 'South Sudan': 'SS', Switzerland: 'CH', Tajikistan: 'TJ', 'The Gambia': 'GM', Gambia: 'GM',
  'Timor-Leste': 'TL', Tunisia: 'TN', Ghana: 'GH', Senegal: 'SN', "Côte d'Ivoire": 'CI', 'South Africa': 'ZA',
  Egypt: 'EG', Ethiopia: 'ET', Uganda: 'UG', Tanzania: 'TZ', Zambia: 'ZM', Zimbabwe: 'ZW', Morocco: 'MA', Algeria: 'DZ',
  Benin: 'BJ', Togo: 'TG', Niger: 'NE', Mali: 'ML', Chad: 'TD', Sudan: 'SD', Rwanda: 'RW', Malawi: 'MW', Liberia: 'LR',
  'Sierra Leone': 'SL', Gabon: 'GA', 'United States': 'US', 'United Kingdom': 'GB', Germany: 'DE', Spain: 'ES',
  Brazil: 'BR', Colombia: 'CO', Peru: 'PE', Chile: 'CL', India: 'IN', Japan: 'JP', 'South Korea': 'KR', Philippines: 'PH',
  Australia: 'AU', 'New Zealand': 'NZ', Canada: 'CA', Hungary: 'HU', Czechia: 'CZ', Portugal: 'PT', Ireland: 'IE',
};

/** Flag picture for a country as a data URL (bundled, no outside request), or null when there is none (e.g. Somaliland). */
export function flagFor(country: string): string | null {
  const code = ISO[country.trim()];
  const svg = code ? (FLAGS as Record<string, string>)[code] : undefined;
  return svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : null;
}
