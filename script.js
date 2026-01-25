// Random User Generator - Fetches user data from API and updates the UI accordingly
const getUserBtn = document.getElementById('getUser');
const userCard = document.getElementById('userCard');
const loading = document.getElementById('loading');
const userImage = document.getElementById('userImage');
const userName = document.getElementById('userName');
const userEmail = document.getElementById('userEmail');
const userLocation = document.getElementById('userLocation');

async function fetchUser() {
    // Show loading, hide card
    loading.classList.remove('hidden');
    userCard.classList.add('hidden');
    
    try {
        // Fetch data from API
        const response = await fetch('https://randomuser.me/api/');
        const data = await response.json();
        const user = data.results[0];
        
        // Update UI with user data
        userImage.src = user.picture.large;
        userName.textContent = `${user.name.first} ${user.name.last}`;
        userEmail.textContent = user.email;
        userLocation.textContent = `${user.location.city}, ${user.location.country}`;
        
        // Hide loading, show card
        loading.classList.add('hidden');
        userCard.classList.remove('hidden');
        
    } catch (error) {
        loading.textContent = 'Error loading user!';
        console.error('Error:', error);
    }
}

getUserBtn.addEventListener('click', fetchUser);