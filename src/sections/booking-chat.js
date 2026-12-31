import { getPublicContactEmail } from "../lib/contact-email.js?v=20261231-1";

const bookingWidget = document.querySelector("#meeting-chat-widget");
const bookingToggle = document.querySelector("#meeting-chat-toggle");
const bookingPanel = document.querySelector("#meeting-chat-panel");
const bookingClose = document.querySelector("#meeting-chat-close");
const bookingLog = document.querySelector("#meeting-chat-log");
const bookingSlots = document.querySelector("#meeting-chat-slots");
const bookingForm = document.querySelector("#meeting-chat-form");
const bookingInput = document.querySelector("#meeting-chat-input");
const bookingInputLabel = document.querySelector("#meeting-chat-input-label");
const bookingService = document.querySelector("#meeting-chat-service");
const bookingSend = bookingForm.querySelector(".meeting-chat-send");
const bookingConfig = window.PORTFOLIO_SUPABASE_CONFIG;

let bookingDetails = {};
let bookingStep = "name";
let meetingTimezone = "Asia/Karachi";
let conversationStarted = false;
let bookingUnavailableMessage = "";
let contactEmailPromise;

function addBookingMessage(text, sender = "assistant") {
  const message = document.createElement("p");
  message.className = `meeting-chat-message is-${sender}`;
  message.textContent = text;
  bookingLog.append(message);
  bookingLog.scrollTop = bookingLog.scrollHeight;
}

function addBookingLink(text, href) {
  const link = document.createElement("a");
  link.className = "meeting-chat-fallback";
  link.href = href;
  link.textContent = text;
  bookingLog.append(link);
  bookingLog.scrollTop = bookingLog.scrollHeight;
}

function addContactFallbackLink(text) {
  if (!contactEmailPromise) {
    const client = window.getPortfolioSupabaseClient?.();
    contactEmailPromise = client
      ? getPublicContactEmail(client)
      : Promise.reject(new Error("The Supabase client could not load."));
  }
  return contactEmailPromise
    .then((email) => addBookingLink(text, `mailto:${email}`))
    .catch((error) => {
      console.error("Could not load the public contact email for the booking fallback:", error);
      addBookingMessage("Direct email is unavailable right now. Please use the contact form on the portfolio.");
    });
}

function setBookingStep(step) {
  bookingStep = step;
  const prompts = {
    name: ["What name should I use for the booking?", "Your name", "text"],
    email: ["What email should receive your meeting confirmation?", "Email address", "email"],
    service: ["What service would you like to discuss?", "Choose a service", "select"],
    summary: ["Briefly tell me what you would like to discuss.", "Project details", "text"]
  };
  const [prompt, placeholder, inputType] = prompts[step];
  addBookingMessage(prompt);
  bookingInput.hidden = inputType === "select";
  bookingService.hidden = inputType !== "select";
  bookingInput.type = inputType === "email" ? "email" : "text";
  bookingInput.placeholder = placeholder;
  bookingInputLabel.textContent = placeholder;
  bookingInput.required = inputType !== "select";
  bookingService.required = inputType === "select";
  bookingSend.textContent = step === "summary" ? "Send request" : "Continue";
  if (inputType === "select") bookingService.focus();
  else bookingInput.focus();
}

async function bookingRequest(functionName, body) {
  const url = `${bookingConfig.url.replace(/\/+$/, "")}/functions/v1/${functionName}`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      apikey: bookingConfig.anonKey,
      Authorization: `Bearer ${bookingConfig.anonKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || "The booking request could not be completed.");
    error.status = response.status;
    error.result = result;
    throw error;
  }
  return result;
}

function formatMeetingTime(start, timezone) {
  return new Intl.DateTimeFormat("en", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone
  }).format(new Date(start));
}

async function submitMeetingRequest() {
  bookingForm.hidden = true;
  addBookingMessage("Finding the next available time and sending your request to the admin for approval...");
  try {
    const result = await bookingRequest("meeting-book", bookingDetails);
    meetingTimezone = result.booking.timezone || meetingTimezone;
    const proposedTime = formatMeetingTime(result.booking.start_at, meetingTimezone);
    addBookingMessage(`Your request is submitted. The proposed meeting time is ${proposedTime}. The admin must confirm it first; we will email you the confirmed time and meeting link after approval.`);
    if (!result.admin_notified) {
      addBookingMessage("The request is saved in the admin dashboard, but the admin email could not be sent.");
    }
    bookingSlots.replaceChildren();
    const another = document.createElement("button");
    another.type = "button";
    another.className = "meeting-chat-secondary";
    another.textContent = "Send another request";
    another.addEventListener("click", startNewConversation);
    bookingSlots.append(another);
  } catch (error) {
    addBookingMessage(error.message);
    bookingSlots.replaceChildren();
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "meeting-chat-secondary";
    retry.textContent = "Try again";
    retry.addEventListener("click", submitMeetingRequest);
    bookingSlots.append(retry);
    await addContactFallbackLink("Or email Haseeb");
  }
}

async function startNewConversation() {
  bookingDetails = {};
  bookingStep = "name";
  bookingLog.replaceChildren();
  bookingSlots.replaceChildren();
  if (bookingUnavailableMessage) {
    bookingForm.hidden = true;
    addBookingMessage(bookingUnavailableMessage);
    await addContactFallbackLink("Email Haseeb");
    return;
  }
  bookingForm.hidden = false;
  setBookingStep("name");
}

bookingForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (bookingStep === "service") {
    if (!bookingService.value) {
      bookingService.focus();
      return;
    }
    bookingDetails.service = bookingService.value;
    addBookingMessage(bookingService.value, "client");
    bookingService.value = "";
    setBookingStep("summary");
    return;
  }

  const value = bookingInput.value.trim();
  if (bookingStep === "name") {
    if (value.length < 2) {
      bookingInput.setCustomValidity("Enter at least two characters.");
      bookingInput.reportValidity();
      bookingInput.setCustomValidity("");
      return;
    }
    bookingDetails.name = value;
    addBookingMessage(value, "client");
    bookingInput.value = "";
    setBookingStep("email");
    return;
  }
  if (bookingStep === "email") {
    if (!bookingInput.checkValidity()) {
      bookingInput.reportValidity();
      return;
    }
    bookingDetails.email = value;
    addBookingMessage(value, "client");
    bookingInput.value = "";
    setBookingStep("service");
    return;
  }
  if (bookingStep === "summary") {
    if (value.length < 5) {
      bookingInput.setCustomValidity("Please add a few details so the meeting can be prepared.");
      bookingInput.reportValidity();
      bookingInput.setCustomValidity("");
      return;
    }
    bookingDetails.project_summary = value;
    addBookingMessage(value, "client");
    bookingInput.value = "";
    await submitMeetingRequest();
  }
});

bookingToggle.addEventListener("click", () => {
  const open = bookingPanel.hidden;
  bookingPanel.hidden = !open;
  bookingToggle.setAttribute("aria-expanded", String(open));
  if (open && !conversationStarted) {
    conversationStarted = true;
    startNewConversation();
  }
});

bookingClose.addEventListener("click", () => {
  bookingPanel.hidden = true;
  bookingToggle.setAttribute("aria-expanded", "false");
  bookingToggle.focus();
});

async function initializeMeetingChat() {
  if (!bookingConfig?.url || !bookingConfig?.anonKey) return;
  const client = window.getPortfolioSupabaseClient?.();
  if (!client) return;
  try {
    const { data, error } = await client
      .from("meeting_settings")
      .select("enabled")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw error;
    if (data?.enabled) {
      bookingWidget.hidden = false;
    } else if (!data) {
      throw new Error("Meeting availability has not been set up yet.");
    }
  } catch (error) {
    console.error("Could not load meeting availability settings:", error);
    bookingUnavailableMessage = "Automated booking is not available right now. Please email me and I will arrange a meeting.";
    bookingWidget.hidden = false;
  }
}

initializeMeetingChat();
