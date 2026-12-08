import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ImagePlus, Save } from 'lucide-react';
import {
  AVAILABILITY_STATUSES,
  BRANCHES,
  CATEGORY_DEFAULT_IMAGES,
  CONDITIONS,
  RESOURCE_CATEGORIES,
  SEMESTERS,
  SHARING_TYPES,
} from '../constants/options';
import { useAuth } from '../context/AuthContext';
import { dataService } from '../lib/dataService';
import { validateResourceInput, type ValidationErrors } from '../lib/validation';
import type {
  AvailabilityStatus,
  ResourceCategory,
  ResourceCondition,
  ResourceInput,
  SharingType,
} from '../types';

export function ResourceFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ResourceCategory>('Textbooks');
  const [subject, setSubject] = useState('');
  const [branch, setBranch] = useState(user?.branch || BRANCHES[0]);
  const [semester, setSemester] = useState<number>(user?.semester ?? 4);
  const [condition, setCondition] = useState<ResourceCondition>('Like New');
  const [sharingType, setSharingType] = useState<SharingType>('Free lending');
  const [rentalPrice, setRentalPrice] = useState('0');
  const [availability, setAvailability] = useState<AvailabilityStatus>('Available');
  const [imageUrl, setImageUrl] = useState(CATEGORY_DEFAULT_IMAGES['Textbooks']);
  const [customImageUsed, setCustomImageUsed] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<ValidationErrors>({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isEdit || !id) return;
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await dataService.getResourceById(id!);
        if (!active) return;
        if (!res) {
          setServerError('Resource not found.');
          return;
        }
        if (user && res.owner_id !== user.id && user.role !== 'admin') {
          setServerError('Unauthorized: Only the resource owner can edit this listing.');
          return;
        }
        setTitle(res.title);
        setDescription(res.description);
        setCategory(res.category);
        setSubject(res.subject);
        setBranch(res.branch);
        setSemester(res.semester);
        setCondition(res.condition);
        setSharingType(res.sharing_type);
        setRentalPrice(String(res.rental_price));
        setAvailability(res.availability);
        setImageUrl(res.image_url);
        setCustomImageUsed(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id, isEdit, user]);

  if (!user) return null;

  const handleCategoryChange = (nextCategory: ResourceCategory) => {
    setCategory(nextCategory);
    if (!customImageUsed) {
      setImageUrl(CATEGORY_DEFAULT_IMAGES[nextCategory]);
    }
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setServerError('');
    try {
      const uploadedUrl = await dataService.uploadResourceImage(file, user.id);
      setImageUrl(uploadedUrl);
      setCustomImageUsed(true);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Image upload failed.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError('');

    const parsedPrice = sharingType === 'Paid rental' ? Number(rentalPrice) : 0;
    const input: ResourceInput = {
      title,
      description,
      category,
      subject,
      branch,
      semester,
      condition,
      sharing_type: sharingType,
      rental_price: parsedPrice,
      availability,
      image_url: imageUrl,
    };

    const errors = validateResourceInput(input);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      if (isEdit && id) {
        const updated = await dataService.updateResource(id, user, input);
        navigate(`/resources/${updated.id}`);
      } else {
        const created = await dataService.createResource(user.id, input);
        navigate(`/resources/${created.id}`);
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not save resource.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center text-slate-500">
        Loading resource editor...
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <Link
        to="/marketplace"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Marketplace
      </Link>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">
          {isEdit ? 'Edit Campus Resource' : 'List a New Campus Resource'}
        </h1>
        <p className="text-sm text-slate-600 mb-6">
          Share textbooks, calculators, lab gear, or notes with fellow students.
        </p>

        {serverError && (
          <div
            role="alert"
            className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div>
            <label htmlFor="res-title" className="block text-sm font-semibold text-slate-700 mb-1">
              Resource Title *
            </label>
            <input
              id="res-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Operating System Concepts (Silberschatz 10th Edition)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            {fieldErrors.title && <p className="text-xs text-rose-600 mt-1">{fieldErrors.title}</p>}
          </div>

          <div>
            <label htmlFor="res-desc" className="block text-sm font-semibold text-slate-700 mb-1">
              Description *
            </label>
            <textarea
              id="res-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe edition, included accessories, condition notes, and pickup instructions..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            {fieldErrors.description && (
              <p className="text-xs text-rose-600 mt-1">{fieldErrors.description}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="res-category"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Category *
              </label>
              <select
                id="res-category"
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as ResourceCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {RESOURCE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="res-subject"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Subject *
              </label>
              <input
                id="res-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Operating Systems"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              {fieldErrors.subject && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.subject}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="res-branch"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Branch *
              </label>
              <select
                id="res-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="res-semester"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Semester *
              </label>
              <select
                id="res-semester"
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="res-condition"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Condition *
              </label>
              <select
                id="res-condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as ResourceCondition)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="res-sharing"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Sharing Type *
              </label>
              <select
                id="res-sharing"
                value={sharingType}
                onChange={(e) => setSharingType(e.target.value as SharingType)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {SHARING_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="res-price" className="block text-sm font-semibold text-slate-700 mb-1">
                Rental Price (₹) {sharingType === 'Paid rental' ? '*' : ''}
              </label>
              <input
                id="res-price"
                type="number"
                min={0}
                step="1"
                disabled={sharingType !== 'Paid rental'}
                value={sharingType === 'Paid rental' ? rentalPrice : '0'}
                onChange={(e) => setRentalPrice(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm disabled:bg-slate-100 disabled:text-slate-500"
              />
              {fieldErrors.rental_price && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.rental_price}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="res-availability"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Availability *
              </label>
              <select
                id="res-availability"
                value={availability}
                onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {AVAILABILITY_STATUSES.map((av) => (
                  <option key={av} value={av}>
                    {av}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <label
                  htmlFor="res-image-upload"
                  className="block text-sm font-semibold text-slate-700"
                >
                  Resource Image
                </label>
                <p className="text-xs text-slate-500">
                  Upload a photo (optional) or use the automatic category illustration.
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer">
                <ImagePlus className="w-4 h-4 text-blue-700" />
                Upload Image
                <input
                  id="res-image-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="h-32 w-full sm:w-64 rounded-xl overflow-hidden border border-slate-200 bg-white">
              <img src={imageUrl} alt="Resource preview" className="w-full h-full object-cover" />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F2942] hover:bg-blue-900 disabled:opacity-60 text-white font-semibold text-sm transition-colors"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Publish Resource'}
            </button>
            <Link
              to="/marketplace"
              className="px-5 py-3 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
