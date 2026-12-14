"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSession } from "next-auth/react";
import { i18n } from "@/lib/i18n";

type FieldErrors = Record<string, string[]>;

type EditProfileProps = {
  initialUsername: string;
  initialDisplayName: string;
  initialBio: string;
  initialLocation: string;
  initialWebsite: string;
  initialWorkExperience: string;
  initialBirthdate: string;
};

export function EditProfile({
  initialUsername,
  initialDisplayName,
  initialBio,
  initialLocation,
  initialWebsite,
  initialWorkExperience,
  initialBirthdate,
}: EditProfileProps) {
  const router = useRouter();
  const { update } = useSession();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [bio, setBio] = useState(initialBio);
  const [location, setLocation] = useState(initialLocation);
  const [website, setWebsite] = useState(initialWebsite);
  const [workExperience, setWorkExperience] = useState(initialWorkExperience);
  const [birthdate, setBirthdate] = useState(initialBirthdate);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setErrors({});

    const response = await fetch("/api/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName,
        bio,
        location,
        website,
        workExperience,
        birthdate,
      }),
    });
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      setError(data?.error ?? i18n.profile.updateError);
      setErrors(data?.details ?? {});
      setBusy(false);
      return;
    }

    await update({
      username: data.user.username,
      name: data.user.displayName,
    });
    setBusy(false);
    router.push(`/profile/${data.user.username}`);
    router.refresh();
  }

  return (
    <div className="content-column">
      <section className="page-heading">
        <div>
          <p className="eyebrow">Your account</p>
          <h1>{i18n.profile.editTitle}</h1>
          <p className="muted">{i18n.profile.editDescription}</p>
        </div>
      </section>

      <form className="edit-profile-card" onSubmit={submit}>
        {error && (
          <div className="notice notice-error" role="alert">
            <p>{error}</p>
            {Object.keys(errors).length > 0 && (
              <ul>
                {Object.entries(errors).map(([field, messages]) =>
                  messages.map((message) => (
                    <li key={`${field}-${message}`}>{message}</li>
                  )),
                )}
              </ul>
            )}
          </div>
        )}

        <label>
          {i18n.profile.nameLabel}
          <input
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            maxLength={50}
            autoComplete="name"
            required
          />
        </label>

        <label>
          {i18n.profile.usernameLabel}
          <input
            value={initialUsername}
            readOnly
            aria-describedby="username-help"
            autoComplete="username"
          />
          <small id="username-help">
            {i18n.profile.usernameHelp}
          </small>
        </label>

        <label>
          {i18n.profile.bioLabel}
          <textarea
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            maxLength={160}
            rows={3}
            placeholder={i18n.profile.bioPlaceholder}
          />
          <small>{bio.length}/160</small>
        </label>

        <label>
          {i18n.profile.locationLabel}
          <input
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            maxLength={100}
            autoComplete="address-level2"
          />
        </label>

        <label>
          {i18n.profile.websiteLabel}
          <input
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
            type="url"
            maxLength={200}
            placeholder="https://example.com"
            autoComplete="url"
          />
        </label>

        <label>
          {i18n.profile.workExperienceLabel}
          <textarea
            value={workExperience}
            onChange={(event) => setWorkExperience(event.target.value)}
            maxLength={200}
            rows={3}
            placeholder={i18n.profile.workExperiencePlaceholder}
          />
          <small>{workExperience.length}/200</small>
        </label>

        <label>
          {i18n.profile.birthdateLabel}
          <input
            value={birthdate}
            onChange={(event) => setBirthdate(event.target.value)}
            type="date"
            max={new Date().toISOString().slice(0, 10)}
          />
        </label>

        <div className="edit-profile-actions">
          <Link className="button button-secondary" href="/profile">
            {i18n.common.cancel}
          </Link>
          <button className="button button-primary" disabled={busy}>
            {busy ? i18n.common.saving : i18n.profile.saveChanges}
          </button>
        </div>
      </form>
    </div>
  );
}
