const API_URL = "https://jsonplaceholder.typicode.com/posts";

const loading = document.querySelector("#loading");
const errorMessage = document.querySelector("#error");
const resultStatus = document.querySelector("#result-status");
const postsContainer = document.querySelector("#posts");
const retryButton = document.querySelector("#retry");

function createPostCard(post) {
  if (
    !post
    || !Number.isInteger(post.id)
    || typeof post.title !== "string"
    || typeof post.body !== "string"
  ) {
    throw new TypeError("The API returned a post with an unexpected format.");
  }

  const card = document.createElement("article");
  card.className = "post-card";

  const postNumber = document.createElement("p");
  postNumber.className = "post-number";
  postNumber.textContent = `Post ${post.id}`;

  const title = document.createElement("h3");
  title.textContent = post.title;

  const body = document.createElement("p");
  body.textContent = post.body;

  card.append(postNumber, title, body);
  return card;
}

async function loadPosts() {
  loading.hidden = false;
  loading.textContent = "Loading posts...";
  errorMessage.hidden = true;
  resultStatus.hidden = true;
  retryButton.hidden = true;
  postsContainer.replaceChildren();

  try {
    const response = await fetch(API_URL);
    if (!response.ok) {
      throw new Error(`The API request failed with status ${response.status}.`);
    }

    const posts = await response.json();
    if (!Array.isArray(posts)) {
      throw new TypeError("The API response was not a list of posts.");
    }

    const cards = posts.map(createPostCard);
    postsContainer.replaceChildren(...cards);
    resultStatus.textContent = `Loaded ${cards.length} posts.`;
    resultStatus.hidden = false;
  } catch (error) {
    const details = error instanceof Error ? error.message : "An unexpected error occurred.";
    errorMessage.textContent = `Could not load posts. ${details} Check your connection and try again.`;
    errorMessage.hidden = false;
    retryButton.hidden = false;
  } finally {
    loading.hidden = true;
  }
}

retryButton.addEventListener("click", loadPosts);
loadPosts();
