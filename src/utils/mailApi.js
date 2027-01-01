export async function sendMailApi(payload) {
  let response;
  try {
    response = await fetch(process.env.mail_Api, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    console.error("Mail API request failed:", error.message);
    return { success: false, error: "Could not connect to the mail service" };
  }

  const responseText = await response.text();
  let result = {};
  if (responseText) {
    try {
      result = JSON.parse(responseText);
    } catch {
      result = { message: responseText };
    }
  }
  if (!response.ok) {
    console.error("Mail API returned status:", response.status);
    return {
      success: false,
      error: result.message || "The mail service could not send the email",
    };
  }

  return { success: true };
}
