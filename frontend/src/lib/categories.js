/**
 * How each department looks and what people call it.
 *
 * `mood` is the colour the shop turns when you are in that department, picked so
 * the white bowls stand out on it and dark ink stays readable. A category the
 * shop adds later falls back to its own name, its own image and a quiet mood.
 */
const DETAILS = {
  daal: { short: 'Daal', hero: '/Products/Chana_Dal.jpg', mood: '#FFC83D', words: 'dal daal pulses' },
  rice: { short: 'Rice', hero: '/Products/Sona_Masuri_Rice.jpg', mood: '#9FD3F6', words: 'rice chawal' },
  flour: { short: 'Atta', hero: '/Products/Gram_Flour_(Besan).jpg', mood: '#FFB48F', words: 'atta aata flour' },
  spices: { short: 'Masale', hero: '/Products/Coriander_Seeds.jpg', mood: '#FF8463', words: 'masala masale spices' },
  snacks: { short: 'Snacks', hero: '/Products/Fusilli_pasta.jpg', mood: '#95DBA4', words: 'snacks namkeen' },
  grocery: { short: 'Grocery', hero: '/Products/Jaggery(Gud).jpg', mood: '#F9B3CB', words: 'grocery kirana' },
};

export const describeCategory = (category) => ({
  short: DETAILS[category?.slug]?.short ?? category?.name ?? '',
  hero: DETAILS[category?.slug]?.hero ?? category?.image ?? '',
  mood: DETAILS[category?.slug]?.mood ?? '#D9E4D2',
});

/** Match on either name, the department, or what people call the department. */
export const searchProducts = (products, text) => {
  const query = text.trim().toLowerCase();
  if (!query) return products;

  return products.filter((product) =>
    [
      product.name,
      product.nameHindi,
      product.category?.name,
      DETAILS[product.category?.slug]?.words,
    ].some((field) => (field ?? '').toLowerCase().includes(query))
  );
};
