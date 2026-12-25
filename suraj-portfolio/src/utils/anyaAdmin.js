export const ADMIN_TOKEN_KEY = "suraj_portfolio_gh_token";

const SECTIONS = ["about", "skills", "education", "projects", "resume", "contact"];

export function isLikelyAdminCommand(text) {
  const s = String(text || "").trim().toLowerCase();
  if (!s) return false;
  // Must contain an imperative edit/admin verb — never triggers on normal visitor questions
  return /\b(add|remove|delete|disable|enable|hide|show|change|update|upload|replace|rename|band|chalu|hatao|hatana|nikalo|jodo|daalo|daal|lagao|badlo|badalna|on karo|off karo)\b/i.test(
    s
  );
}

/**
 * Parses natural English & Hinglish admin commands into a safe, previewable patch.
 * Returns:
 * - { type: "upload", uploadKind: "resume" | "hero_image", slideIndex?: number, summary }
 * - { type: "patch", summary, commitMessage, apply: (data) => nextData }
 * - null if the command could not be matched to a valid portfolio edit.
 */
export function parseAdminCommand(rawText) {
  const text = String(rawText || "").trim();
  const lower = text.toLowerCase();

  // 1. Section Enable / Disable (visibility)
  const disableMatch = lower.match(/\b(disable|hide|off|band|hatao)\b/);
  const enableMatch = lower.match(/\b(enable|show|on|chalu)\b/);
  if (disableMatch || enableMatch) {
    const targetSection = SECTIONS.find((sec) => new RegExp(`\\b${sec}\\b`, "i").test(lower));
    if (targetSection && (/\b(section|page|part)\b/i.test(lower) || /\b(disable|enable|hide|show|band|chalu|off|on)\b/i.test(lower))) {
      const enabled = Boolean(enableMatch && !disableMatch);
      return {
        type: "patch",
        summary: `${enabled ? "Enable" : "Disable"} the "${targetSection}" section on your portfolio.`,
        commitMessage: `chore(admin): ${enabled ? "enable" : "disable"} ${targetSection} section`,
        apply(data) {
          const next = structuredClone(data);
          next.visibility = { ...(next.visibility || {}), [targetSection]: enabled };
          return next;
        },
      };
    }
  }

  // 2. File upload requests (Resume PDF or Hero Photo)
  if (/\b(upload|replace|change|naya|new)\b/i.test(lower) && /\b(resume|cv|pdf)\b/i.test(lower)) {
    return {
      type: "upload",
      uploadKind: "resume",
      summary: "Select a new Resume PDF from your device to upload & publish.",
    };
  }
  if (/\b(upload|replace|change|naya|new)\b/i.test(lower) && /\b(hero|profile|photo|image|pic|dp)\b/i.test(lower)) {
    const numMatch = lower.match(/\b(?:slide|photo|image)?\s*(\d+)\b/);
    const slideIndex = numMatch ? Math.max(0, Number(numMatch[1]) - 1) : 0;
    return {
      type: "upload",
      uploadKind: "hero_image",
      slideIndex,
      summary: `Select a new photo from your device for Hero Slide #${slideIndex + 1}.`,
    };
  }

  // 3. Add Skill: "add skill TypeScript in Frontend" / "Backend me FastAPI skill add karo"
  const addSkillEn = text.match(/add\s+skill\s+(.+?)(?:\s+(?:in|to|under)\s+(.+))?$/i);
  const addSkillHi = text.match(/(.+?)\s+(?:me|mein)\s+(.+?)\s+skill\s+(?:add|jodo|daal|lagao)/i);
  if (addSkillEn || addSkillHi) {
    const skillName = (addSkillEn ? addSkillEn[1] : addSkillHi[2]).replace(/['"]/g, "").trim();
    const catQuery = (addSkillEn ? addSkillEn[2] : addSkillHi[1])?.trim() || "";
    if (skillName) {
      return {
        type: "patch",
        summary: `Add skill "${skillName}"${catQuery ? ` to "${catQuery}"` : ""}.`,
        commitMessage: `chore(admin): add skill ${skillName}`,
        apply(data) {
          const next = structuredClone(data);
          let catIdx = 0;
          if (catQuery) {
            const found = next.skillCategories.findIndex((c) =>
              c.category.toLowerCase().includes(catQuery.toLowerCase())
            );
            if (found >= 0) catIdx = found;
          }
          if (!next.skillCategories[catIdx]) {
            next.skillCategories.push({ category: catQuery || "Other", skills: [] });
            catIdx = next.skillCategories.length - 1;
          }
          const exists = next.skillCategories[catIdx].skills.some(
            (s) => s.name.toLowerCase() === skillName.toLowerCase()
          );
          if (!exists) {
            next.skillCategories[catIdx].skills.push({
              name: skillName,
              iconKey: skillName.toLowerCase().replace(/[^a-z0-9]/g, ""),
              color: "from-red-600 to-red-400",
            });
          }
          return next;
        },
      };
    }
  }

  // 4. Delete / Remove Skill: "remove skill Canva" / "Canva skill hatao"
  const delSkillEn = text.match(/(?:remove|delete)\s+skill\s+(.+)/i);
  const delSkillHi = text.match(/(.+?)\s+skill\s+(?:remove|delete|hatao|nikalo)/i);
  if (delSkillEn || delSkillHi) {
    const skillName = (delSkillEn ? delSkillEn[1] : delSkillHi[1]).replace(/['"]/g, "").trim();
    if (skillName) {
      return {
        type: "patch",
        summary: `Remove skill "${skillName}" from Skills.`,
        commitMessage: `chore(admin): remove skill ${skillName}`,
        apply(data) {
          const next = structuredClone(data);
          next.skillCategories = next.skillCategories.map((cat) => ({
            ...cat,
            skills: cat.skills.filter((s) => s.name.toLowerCase() !== skillName.toLowerCase()),
          }));
          return next;
        },
      };
    }
  }

  // 5. Delete Hero Slide: "delete hero slide 2" / "hero slide 2 hatao"
  const delSlide = lower.match(/(?:delete|remove|hatao)\s+(?:hero\s+)?slide\s*(\d+)|(?:hero\s+)?slide\s*(\d+)\s+(?:delete|remove|hatao)/i);
  if (delSlide) {
    const slideNum = Number(delSlide[1] || delSlide[2]);
    return {
      type: "patch",
      summary: `Delete Hero Slide #${slideNum}.`,
      commitMessage: `chore(admin): remove hero slide ${slideNum}`,
      apply(data) {
        const next = structuredClone(data);
        if (next.heroSlides.length <= 1) {
          throw new Error("At least 1 Hero slide must remain.");
        }
        next.heroSlides = next.heroSlides.filter((_, idx) => idx !== slideNum - 1);
        return next;
      },
    };
  }

  // 6. Update Hero Title / Subtitle: "change hero title to ..." / "hero subtitle update karo to ..."
  const heroTitleMatch = text.match(/(?:hero\s+)?title\s+(?:ko\s+)?(?:change|update|badlo)?\s*(?:karo\s+)?(?:to|as|=|:)?\s+["']?(.+?)["']?$/i);
  if (heroTitleMatch && /\bhero\b/i.test(lower) && /\btitle\b/i.test(lower)) {
    const val = heroTitleMatch[1].trim();
    return {
      type: "patch",
      summary: `Update Hero Slide #1 title to "${val}".`,
      commitMessage: "chore(admin): update hero title",
      apply(data) {
        const next = structuredClone(data);
        if (next.heroSlides[0]) next.heroSlides[0].title = val;
        return next;
      },
    };
  }

  const heroSubMatch = text.match(/(?:hero\s+)?subtitle\s+(?:ko\s+)?(?:change|update|badlo)?\s*(?:karo\s+)?(?:to|as|=|:)?\s+["']?(.+?)["']?$/i);
  if (heroSubMatch && /\bhero\b/i.test(lower) && /\bsubtitle\b/i.test(lower)) {
    const val = heroSubMatch[1].trim();
    return {
      type: "patch",
      summary: `Update Hero Slide #1 subtitle to "${val}".`,
      commitMessage: "chore(admin): update hero subtitle",
      apply(data) {
        const next = structuredClone(data);
        if (next.heroSlides[0]) next.heroSlides[0].subtitle = val;
        return next;
      },
    };
  }

  // 7. Delete Project: "delete project Samim Portfolio" / "Samim Portfolio project hatao"
  const delProjEn = text.match(/(?:delete|remove)\s+project\s+(.+)/i);
  const delProjHi = text.match(/(.+?)\s+project\s+(?:delete|remove|hatao|nikalo)/i);
  if (delProjEn || delProjHi) {
    const projName = (delProjEn ? delProjEn[1] : delProjHi[1]).replace(/['"]/g, "").trim();
    return {
      type: "patch",
      summary: `Remove project "${projName}" from Projects.`,
      commitMessage: `chore(admin): remove project ${projName}`,
      apply(data) {
        const next = structuredClone(data);
        next.projects = next.projects.filter(
          (p) => !p.title.toLowerCase().includes(projName.toLowerCase())
        );
        return next;
      },
    };
  }

  // 8. Update Contact (WhatsApp / Email / GitHub / LinkedIn / Instagram / Twitter)
  const contactKeys = [
    { key: "whatsapp", match: /\b(whatsapp|phone|mobile|number)\b/i, prefix: "https://wa.me/" },
    { key: "email", match: /\b(email|gmail|mail)\b/i, prefix: "mailto:" },
    { key: "github", match: /\bgithub\b/i, prefix: "" },
    { key: "linkedin", match: /\blinkedin\b/i, prefix: "" },
    { key: "instagram", match: /\b(instagram|insta)\b/i, prefix: "" },
    { key: "twitter", match: /\b(twitter|x)\b/i, prefix: "" },
  ];

  for (const ck of contactKeys) {
    if (ck.match.test(lower) && /\b(change|update|set|badlo|karo|to)\b/i.test(lower)) {
      const valMatch = text.match(/(?:to|=|:)\s+([^\s"']+.*)$/i);
      if (valMatch) {
        const val = valMatch[1].replace(/['"]/g, "").trim();
        return {
          type: "patch",
          summary: `Update ${ck.key} contact to "${val}".`,
          commitMessage: `chore(admin): update ${ck.key} contact`,
          apply(data) {
            const next = structuredClone(data);
            const item = next.contact.items.find((c) => c.iconKey === ck.key);
            if (item) {
              item.value = val;
              if (ck.key === "whatsapp") {
                const digits = val.replace(/[^0-9]/g, "");
                item.href = `https://wa.me/${digits}`;
              } else if (ck.key === "email") {
                item.href = `mailto:${val}`;
              } else if (val.startsWith("http")) {
                item.href = val;
              }
            }
            return next;
          },
        };
      }
    }
  }

  // 9. Update About Subtitle
  if (/\babout\b/i.test(lower) && /\b(subtitle|tagline|bio)\b/i.test(lower)) {
    const valMatch = text.match(/(?:to|=|:)\s+["']?(.+?)["']?$/i);
    if (valMatch) {
      const val = valMatch[1].trim();
      return {
        type: "patch",
        summary: `Update About subtitle to "${val}".`,
        commitMessage: "chore(admin): update about subtitle",
        apply(data) {
          const next = structuredClone(data);
          next.about.subtitle = val;
          return next;
        },
      };
    }
  }

  return null;
}
