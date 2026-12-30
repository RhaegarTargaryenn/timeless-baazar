import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Trash2, Plus } from '../../components/icons';
import toast from 'react-hot-toast';

import PageHeader from '../../components/PageHeader';
import { Price } from '../../components/ProductCard';
import ProductPhoto from '../../components/ProductPhoto';
import HoldButton from '../../components/reactbits/HoldButton';
import { Button, cx } from '../../components/ui';
import { api, paiseToRupees, rupeesToPaise } from '../../lib/api';
import { describeCategory } from '../../lib/categories';
import { expireCatalogue } from '../../lib/catalogue';
import { MOODS } from '../../lib/moods';
import { DepartmentChips, Field, RowsSkeleton, Toggle, inputClass } from './kit';

const slugify = (value) =>
  value
    .toLowerCase()
    .replace(/[()]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const emptyVariant = () => ({ label: '', price: '', mrp: '', isActive: true });

const AdminProductForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = id === 'new';

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const [form, setForm] = useState({
    name: '',
    nameHindi: '',
    slug: '',
    description: '',
    category: '',
    images: [''],
    variants: [emptyVariant()],
    isActive: true,
    tags: [],
  });

  // The slug is derived from the name while creating, but frozen once saved:
  // it is in URLs, and changing it silently breaks any link already shared.
  const [slugTouched, setSlugTouched] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const { categories: list } = await api.get('/categories?all=true');
        setCategories(list);

        if (isNew) {
          setForm((f) => ({ ...f, category: list[0]?._id ?? '' }));
          return;
        }

        const { product } = await api.get(`/products/${id}`);
        setForm({
          name: product.name,
          nameHindi: product.nameHindi ?? '',
          slug: product.slug,
          description: product.description ?? '',
          category: product.category?._id ?? product.category,
          images: product.images?.length ? product.images : [''],
          variants: product.variants.map((v) => ({
            _id: v._id,
            label: v.label,
            price: String(paiseToRupees(v.price)),
            mrp: v.mrp ? String(paiseToRupees(v.mrp)) : '',
            isActive: v.isActive,
          })),
          isActive: product.isActive,
          tags: product.tags ?? [],
        });
        setSlugTouched(true);
      } catch (error) {
        toast.error(error.message);
        navigate('/admin/products');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [id, isNew, navigate]);

  const setField = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setFieldErrors((e) => ({ ...e, [key]: undefined }));
  };

  const setVariant = (index, key, value) => {
    setForm((f) => ({
      ...f,
      variants: f.variants.map((v, i) => (i === index ? { ...v, [key]: value } : v)),
    }));
  };

  const validate = () => {
    const errors = {};
    if (!form.name.trim()) errors.name = 'Name is required';
    if (!form.category) errors.category = 'Pick a category';

    const usable = form.variants.filter((v) => v.label.trim() && Number(v.price) > 0);
    if (usable.length === 0) errors.variants = 'Add at least one size with a price';

    const badMrp = form.variants.find(
      (v) => v.mrp && Number(v.mrp) > 0 && rupeesToPaise(v.mrp) <= rupeesToPaise(v.price)
    );
    if (badMrp) {
      errors.variants = `"${badMrp.label || 'A size'}": the crossed-out price must be higher than the selling price`;
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    const payload = {
      name: form.name.trim(),
      nameHindi: form.nameHindi.trim(),
      slug: (form.slug || slugify(form.name)).trim(),
      description: form.description.trim(),
      category: form.category,
      images: form.images.map((i) => i.trim()).filter(Boolean),
      isActive: form.isActive,
      tags: form.tags,
      variants: form.variants
        .filter((v) => v.label.trim() && Number(v.price) > 0)
        .map((v) => ({
          ...(v._id ? { _id: v._id } : {}),
          label: v.label.trim(),
          price: rupeesToPaise(v.price),
          mrp: v.mrp && Number(v.mrp) > 0 ? rupeesToPaise(v.mrp) : null,
          isActive: v.isActive,
        })),
    };

    setSaving(true);
    try {
      if (isNew) {
        await api.post('/products', payload);
        toast.success(`${payload.name} is added`);
      } else {
        await api.patch(`/products/${id}`, payload);
        toast.success(`${payload.name} is saved`);
      }
      expireCatalogue();
      navigate('/admin/products');
    } catch (error) {
      // The API returns per-field details on a 400 — surface them next to the
      // inputs rather than as one opaque toast.
      if (error.details?.length) {
        toast.error(error.details.map((d) => d.message).join('. '));
      } else {
        toast.error(error.message);
      }
    } finally {
      setSaving(false);
    }
  };

  /*
    A product deleted by mistake cannot be brought back, so the button has to be
    held down for two seconds. Hiding it is one switch, right above.
  */
  const handleDelete = async () => {
    try {
      await api.delete(`/products/${id}`);
      toast.success(`${form.name} is deleted`);
      expireCatalogue();
      navigate('/admin/products');
    } catch (error) {
      toast.error(error.message);
    }
  };

  const category = categories.find((one) => one._id === form.category);
  const cheapest = form.variants
    .filter((variant) => Number(variant.price) > 0)
    .sort((a, b) => Number(a.price) - Number(b.price))[0];

  return (
    <>
      <PageHeader
        title={isNew ? 'New product' : 'Edit product'}
        mood={category ? describeCategory(category).mood : MOODS.mint}
        onBack={() => navigate('/admin/products')}
      />
      <div className="max-w-3xl mx-auto px-4">
        {loading ? (
          <RowsSkeleton label="Loading the product" count={3} className="h-[160px]" />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-8">
            {/* What a customer will see, changing as you type. */}
            <div className="flex items-center gap-4">
              <ProductPhoto src={form.images[0]} className="w-[120px] shrink-0 rounded-tile" />
              <div className="min-w-0">
                <p className="text-[23px] leading-[27px] font-bold text-ink">
                  {form.name || 'Product name'}
                </p>
                <p className="text-[16px] text-ink-muted">{form.nameHindi}</p>
                {cheapest && (
                  <p className="mt-1.5 flex items-baseline gap-1.5">
                    <Price paise={rupeesToPaise(cheapest.price)} className="text-[21px]" />
                    <span className="text-[14px] text-ink-muted">{cheapest.label}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" error={fieldErrors.name}>
                <input
                  value={form.name}
                  onChange={(e) => {
                    setField('name', e.target.value);
                    if (!slugTouched) setField('slug', slugify(e.target.value));
                  }}
                  placeholder="Arhar Dal"
                  className={inputClass}
                />
              </Field>
              <Field label="Name in Hindi">
                <input
                  value={form.nameHindi}
                  onChange={(e) => setField('nameHindi', e.target.value)}
                  placeholder="अरहर दाल"
                  className={inputClass}
                />
              </Field>

              <Field
                as="div"
                label="Department"
                error={fieldErrors.category}
                className="sm:col-span-2 min-w-0"
              >
                <DepartmentChips
                  id="admin-form"
                  categories={categories}
                  value={category?.slug}
                  onChange={(slug, chosen) => setField('category', chosen._id)}
                  className="-mx-4 px-4"
                />
              </Field>

              <Field label="About it" className="sm:col-span-2">
                <textarea
                  value={form.description}
                  onChange={(e) => setField('description', e.target.value)}
                  rows={2}
                  placeholder="Optional"
                  className={cx(inputClass, '!h-auto py-3.5 leading-[22px]')}
                />
              </Field>
              <Field
                label="Photo"
                hint="Paste a link to the picture. Uploading from the phone is not ready yet."
                className="sm:col-span-2"
              >
                <input
                  value={form.images[0] ?? ''}
                  onChange={(e) => setField('images', [e.target.value])}
                  placeholder="/Products/Toor_dal.jpg"
                  className={inputClass}
                />
              </Field>
            </div>

            <section>
              <h2 className="text-[21px] font-bold text-ink">Sizes and prices</h2>
              <p className="text-[14px] text-ink-muted">
                The old price is shown crossed out. Leave it empty if there is no offer.
              </p>
              {fieldErrors.variants && (
                <p className="mt-2 text-[14px] text-coral">{fieldErrors.variants}</p>
              )}

              <div className="mt-3 space-y-3">
                {form.variants.map((variant, index) => (
                  <div key={variant._id ?? index} className="p-4 rounded-tile bg-surface-sunken">
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { key: 'label', label: 'Size', placeholder: '1 kg' },
                        { key: 'price', label: 'Price', placeholder: '132' },
                        { key: 'mrp', label: 'Old price', placeholder: 'None' },
                      ].map(({ key, label, placeholder }) => (
                        <Field key={key} label={label}>
                          <span className="relative block">
                            {key !== 'label' && (
                              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[16px] text-ink-muted">
                                ₹
                              </span>
                            )}
                            <input
                              type={key === 'label' ? 'text' : 'number'}
                              inputMode={key === 'label' ? undefined : 'decimal'}
                              step={key === 'label' ? undefined : 'any'}
                              value={variant[key]}
                              onChange={(e) => setVariant(index, key, e.target.value)}
                              placeholder={placeholder}
                              className={cx(
                                inputClass,
                                'price-input !bg-surface-raised font-semibold tabular !pr-2',
                                key === 'label' ? '!pl-3.5' : '!pl-7'
                              )}
                            />
                          </span>
                        </Field>
                      ))}
                    </div>
                    <div className="mt-3 h-11 flex items-center gap-3">
                      <Toggle
                        checked={variant.isActive}
                        onChange={(next) => setVariant(index, 'isActive', next)}
                        label={`${variant.label || 'This size'} in stock`}
                      />
                      <span className="flex-1 text-[16px] font-semibold text-ink">
                        {variant.isActive ? 'In stock' : 'Out of stock'}
                      </span>
                      {form.variants.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              variants: f.variants.filter((_, i) => i !== index),
                            }))
                          }
                          aria-label={`Remove ${variant.label || 'this size'}`}
                          className="press w-11 h-11 rounded-full bg-surface-raised text-ink-muted flex items-center justify-center"
                        >
                          <Trash2 className="w-[18px] h-[18px]" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm((f) => ({ ...f, variants: [...f.variants, emptyVariant()] }))
                }
                className="press mt-3 w-full h-14 rounded-full bg-surface-sunken text-ink text-[16px] font-semibold flex items-center justify-center gap-2"
              >
                <Plus className="w-5 h-5" />
                Add another size
              </button>
            </section>

            <div className="flex items-center gap-4">
              <div className="flex-1">
                <p className="text-[17px] font-semibold text-ink">Show on the shop</p>
                <p className="text-[14px] text-ink-muted">
                  Switch it off to hide the product and keep it here.
                </p>
              </div>
              <Toggle
                checked={form.isActive}
                onChange={(next) => setField('isActive', next)}
                label="Show on the shop"
              />
            </div>

            {!isNew && (
              <div>
                <HoldButton
                  onHold={handleDelete}
                  onTap={() => toast('Keep holding to delete')}
                  icon={<Trash2 className="w-5 h-5" />}
                  doneLabel="Deleting"
                  className="admin-delete"
                  backgroundColor="rgb(var(--surface-sunken))"
                  textColor="#E5484D"
                  fillColor="#D6363B"
                  radius={28}
                  glow={false}
                >
                  Hold to delete
                </HoldButton>
                <p className="mt-2 text-center text-[14px] text-ink-muted">
                  A deleted product cannot be brought back.
                </p>
              </div>
            )}

            <div className="sticky z-20 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] sm:bottom-4">
              <Button type="submit" size="lg" fullWidth loading={saving} className="!h-[60px]">
                {isNew ? 'Add to the shop' : 'Save'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </>
  );
};

export default AdminProductForm;
