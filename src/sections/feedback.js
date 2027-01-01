import { applyPortfolioAppearance } from "../lib/portfolio-appearance.js?v=20270102-2";

const feedbackForm = document.querySelector("#feedback-form");
const feedbackText = document.querySelector("#feedback-text");
const feedbackSubmitButton = document.querySelector("#feedback-submit-button");
const feedbackMessage = document.querySelector("#feedback-message");

async function loadPortfolioAppearance() {
  try {
    const supabase = window.getPortfolioSupabaseClient?.();
    if (!supabase) throw new Error("The Supabase client could not load.");
    await applyPortfolioAppearance(supabase);
  } catch (error) {
    console.error("Could not load the public portfolio appearance:", error);
  }
}

loadPortfolioAppearance();

function setFeedbackMessage(message, kind = "") {
  feedbackMessage.textContent = message;
  feedbackMessage.dataset.kind = kind;
}

function readFeedbackToken() {
  const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
  window.history.replaceState({}, "", window.location.pathname);
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

const feedbackToken = readFeedbackToken();
if (feedbackToken) {
  feedbackForm.hidden = false;
} else {
  setFeedbackMessage("This feedback link is missing or invalid. Please ask HaseebTech for a new link.", "error");
}

feedbackForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const testimonial = feedbackText.value.trim();
  if (testimonial.length < 10 || testimonial.length > 1200) {
    setFeedbackMessage("Please enter between 10 and 1,200 characters.", "error");
    return;
  }
  if (!feedbackToken) {
    setFeedbackMessage("This feedback link is invalid. Please ask HaseebTech for a new link.", "error");
    return;
  }

  feedbackSubmitButton.disabled = true;
  feedbackSubmitButton.textContent = "Sending...";
  setFeedbackMessage("Submitting your feedback...");
  try {
    const supabase = window.getPortfolioSupabaseClient?.();
    if (!supabase) throw new Error("Feedback is temporarily unavailable. Please try again later.");
    const { error } = await supabase.functions.invoke("feedback-submit", {
      body: {
        token: feedbackToken,
        testimonial,
        permission_confirmed: feedbackForm.elements.namedItem("permission_confirmed").checked
      }
    });
    if (error) {
      const response = error.context;
      if (response && typeof response.clone === "function") {
        const body = await response.clone().json().catch(() => null);
        if (typeof body?.error === "string") throw new Error(body.error);
      }
      throw new Error("Your feedback could not be submitted. The link may have expired or already been used.");
    }

    feedbackForm.hidden = true;
    setFeedbackMessage(
      "Thank you for sharing your feedback. It has been sent privately for review.",
      "success"
    );
  } catch (error) {
    setFeedbackMessage(error.message || "Your feedback could not be submitted. Please try again later.", "error");
    feedbackSubmitButton.disabled = false;
    feedbackSubmitButton.textContent = "Send feedback";
  }
});
