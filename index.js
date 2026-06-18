// paste your exact Firebase configuration from your browser tab right here:
const firebaseConfig = {
    apiKey: "AIzaSyCWy7PbTMbZQlN-ZOO6dxSc0fAagzSBkTw",
    authDomain: "galiweb-8a624.firebaseapp.com",
    projectId: "galiweb-8a624", 
    storageBucket: "galiweb-8a624.firebasestorage.app",
    messagingSenderId: "953280491692",
    appId: "1:953280491692:web:d3657debc73a5fda77ef09"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const storage = firebase.storage();

const fileInput = document.getElementById('video-upload');
const newVideosContainer = document.getElementById('new-videos-container');
const feed = document.getElementById('feed');

// Track active tab state globally
let currentTab = 'for-you';

// Helper to get liked video IDs array from browser local storage
function getLocalLikedVideos() {
    const liked = localStorage.getItem('my_liked_videos');
    return liked ? JSON.parse(liked) : [];
}

// Helper to save liked video IDs array to browser local storage
function saveLocalLikedVideos(likedArray) {
    localStorage.setItem('my_liked_videos', JSON.stringify(likedArray));
}

// Main Video Structure Generator Factory
function createVideoElementStructure(downloadURL, videoId, initialLikes, initialViews) {
    const videoWrapper = document.createElement('div');
    videoWrapper.classList.add('video-wrapper');
    videoWrapper.setAttribute('data-id', videoId); // Attach ID tag to the HTML wrapper element
    
    // Check if this specific video was already liked by the user previously
    const localLikes = getLocalLikedVideos();
    const isCurrentlyLikedLocally = localLikes.includes(videoId);
    const heartIcon = isCurrentlyLikedLocally ? '❤️' : '🤍';

    // If we are currently on the 'liked' tab, hide new clips unless they are liked
    if (currentTab === 'liked' && !isCurrentlyLikedLocally) {
        videoWrapper.style.display = 'none';
    }

    videoWrapper.innerHTML = `
        <video src="${downloadURL}" loop muted controls></video>
        
        <div class="video-sidebar">
            <div class="action-btn like-btn">${heartIcon}</div>
            <div class="action-label like-count">${initialLikes}</div>
            
            <div class="action-btn comment-btn">💬</div>
            <div class="action-label comment-count">0</div>
            
            <div class="action-btn view-icon" style="cursor: default;">👁️</div>
            <div class="action-label view-count">${initialViews}</div>
        </div>

        <div class="comment-panel">
            <div class="comment-header">
                <span>Comments</span>
                <span class="close-comments">✕</span>
            </div>
            <div class="comments-list"></div>
            <div class="comment-input-area">
                <input type="text" placeholder="Add comment..." class="comment-input-field">
                <button class="comment-submit-btn">➔</button>
            </div>
        </div>
    `;

    const videoRef = db.collection('videos').doc(videoId);
    const likeBtn = videoWrapper.querySelector('.like-btn');
    const likeCountLabel = videoWrapper.querySelector('.like-count');
    const viewCountLabel = videoWrapper.querySelector('.view-count');
    const videoElement = videoWrapper.querySelector('video');
    
    const commentBtn = videoWrapper.querySelector('.comment-btn');
    const commentPanel = videoWrapper.querySelector('.comment-panel');
    const closeComments = videoWrapper.querySelector('.close-comments');
    const commentSubmitBtn = videoWrapper.querySelector('.comment-submit-btn');
    const commentInputField = videoWrapper.querySelector('.comment-input-field');
    const commentsList = videoWrapper.querySelector('.comments-list');
    const commentCountLabel = videoWrapper.querySelector('.comment-count');

    if (isCurrentlyLikedLocally) {
        likeBtn.classList.add('liked');
    }

    videoRef.onSnapshot((doc) => {
        if (doc.exists) {
            const data = doc.data();
            likeCountLabel.innerText = data.likes;
            viewCountLabel.innerText = data.views;
        }
    });

    commentBtn.addEventListener('click', () => commentPanel.classList.add('open'));
    closeComments.addEventListener('click', () => commentPanel.classList.remove('open'));

    // Like Click Trigger updating BOTH Firebase and browser memory lists
    likeBtn.addEventListener('click', function() {
        likeBtn.classList.toggle('liked');
        let currentLikesList = getLocalLikedVideos();
        
        if (likeBtn.classList.contains('liked')) {
            likeBtn.innerText = '❤️';
            if (!currentLikesList.includes(videoId)) {
                currentLikesList.push(videoId);
            }
            videoRef.update({ likes: firebase.firestore.FieldValue.increment(1) });
        } else {
            likeBtn.innerText = '🤍';
            currentLikesList = currentLikesList.filter(id => id !== videoId);
            videoRef.update({ likes: firebase.firestore.FieldValue.increment(-1) });
            
            // Dynamic behavior: If you unlike a video while looking at the 'liked' tab, hide it instantly!
            if (currentTab === 'liked') {
                videoWrapper.style.display = 'none';
            }
        }
        
        saveLocalLikedVideos(currentLikesList);
    });
    
    videoElement.addEventListener('play', function() {
        videoRef.update({ views: firebase.firestore.FieldValue.increment(1) });
    }, { once: true });

    commentSubmitBtn.addEventListener('click', executeCommentSubmit);
    commentInputField.addEventListener('keypress', (e) => { if (e.key === 'Enter') executeCommentSubmit(); });

    function executeCommentSubmit() {
        const text = commentInputField.value.trim();
        if (text !== '') {
            videoRef.collection('comments').add({ text: text, createdAt: Date.now() });
            commentInputField.value = '';
        }
    }

    videoRef.collection('comments').orderBy('createdAt', 'asc').onSnapshot((querySnapshot) => {
        commentsList.innerHTML = '';
        commentCountLabel.innerText = querySnapshot.size;
        querySnapshot.forEach((doc) => {
            const comment = doc.data();
            const commentElement = document.createElement('div');
            commentElement.classList.add('single-comment');
            commentElement.innerText = comment.text;
            commentsList.appendChild(commentElement);
        });
        commentsList.scrollTop = commentsList.scrollHeight;
    });

    return videoWrapper;
}

// Upload Listener
fileInput.addEventListener('change', function(event) {
    const file = event.target.files[0];
    if (file) {
        const videoId = "vid_" + Date.now();
        const storageRef = storage.ref('user_videos/' + videoId + '.mp4');
        alert("Uploading video to the cloud... please wait a moment!");

        storageRef.put(file).then(function(snapshot) {
            return snapshot.ref.getDownloadURL();
        }).then(function(downloadURL) {
            const videoRef = db.collection('videos').doc(videoId);
            videoRef.set({
                videoUrl: downloadURL,
                likes: 0,
                views: 0,
                createdAt: Date.now()
            });

            const videoWrapper = createVideoElementStructure(downloadURL, videoId, 0, 0);
            newVideosContainer.insertBefore(videoWrapper, newVideosContainer.firstChild);
            feed.scrollTo({ top: 0, behavior: 'smooth' });
            fileInput.value = '';
            alert("Upload finished!");
        });
    }
});

// Load Feed system database query
function loadVideosFromDatabase() {
    db.collection('videos').orderBy('createdAt', 'desc').get().then((querySnapshot) => {
        querySnapshot.forEach((doc) => {
            const videoData = doc.data();
            const videoWrapper = createVideoElementStructure(videoData.videoUrl, doc.id, videoData.likes, videoData.views);
            newVideosContainer.appendChild(videoWrapper);
        });
    });
}
loadVideosFromDatabase();

// --- TAB SWITCH FILTER LOGIC ---
const tabForYou = document.getElementById('tab-for-you');
const tabLiked = document.getElementById('tab-liked');

tabForYou.addEventListener('click', () => {
    tabForYou.classList.add('active');
    tabLiked.classList.remove('active');
    currentTab = 'for-you';
    
    // Show ALL video wrapper blocks
    const allVideos = document.querySelectorAll('.video-wrapper');
    allVideos.forEach(video => {
        video.style.display = 'block';
    });
});

tabLiked.addEventListener('click', () => {
    tabLiked.classList.add('active');
    tabForYou.classList.remove('active');
    currentTab = 'liked';
    
    const allVideos = document.querySelectorAll('.video-wrapper');
    const localLikes = getLocalLikedVideos();
    
    allVideos.forEach(video => {
        const videoId = video.getAttribute('data-id');
        // If this video ID is in our local liked array list, show it. Otherwise, hide it!
        if (localLikes.includes(videoId)) {
            video.style.display = 'block';
        } else {
            video.style.display = 'none';
        }
    });
});

const navHomeBtn = document.getElementById('nav-home-btn');
const navProfileBtn = document.getElementById('nav-profile-btn');
const profileView = document.getElementById('profile-view');
const profileUsername = document.getElementById('profile-username');
const usernameInput = document.getElementById('username-input');
const editUsernameBtn = document.getElementById('edit-username-btn');
const statLikedCount = document.getElementById('stat-liked-count');

// Load saved nickname
function initProfileDashboard() {
    const savedName = localStorage.getItem('profile_nickname');
    if (savedName) {
        profileUsername.innerText = savedName;
    } else {
        profileUsername.innerText = "Guest_Gamer";
    }
}

// Mobile toggle button: Swaps between text view and input box field view
editUsernameBtn.addEventListener('click', () => {
    if (usernameInput.style.display === 'none') {
        // Switch to EDIT MODE
        usernameInput.value = profileUsername.innerText;
        profileUsername.style.display = 'none';
        usernameInput.style.display = 'block';
        usernameInput.focus();
        editUsernameBtn.innerText = "Save Name";
        editUsernameBtn.style.backgroundColor = "#fe2c55"; // Make it turn pink to indicate saving
    } else {
        // Switch to SAVE MODE
        const newName = usernameInput.value.trim();
        if (newName !== "") {
            localStorage.setItem('profile_nickname', newName);
            profileUsername.innerText = newName;
        }
        
        usernameInput.style.display = 'none';
        profileUsername.style.display = 'block';
        editUsernameBtn.innerText = "Edit Username";
        editUsernameBtn.style.backgroundColor = "#222";
    }
});

// Save instantly if they hit the blue "Enter/Done" key on their mobile keyboard
usernameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        editUsernameBtn.click();
    }
});

// Navigation Controls
navProfileBtn.addEventListener('click', () => {
    profileView.style.display = 'flex';
    feed.style.display = 'none';
    const localLikes = getLocalLikedVideos();
    statLikedCount.innerText = localLikes.length;
});

navHomeBtn.addEventListener('click', () => {
    profileView.style.display = 'none';
    feed.style.display = 'block';
});

initProfileDashboard();