// ===== GLOBAL FUNCTIONS =====

// Toggle mobile menu
function toggleMenu() {
    const navLinks = document.querySelector('.nav-links');
    navLinks.style.display = navLinks.style.display === 'flex' ? 'none' : 'flex';
}

// Toggle password visibility
function togglePassword(inputId) {
    const input = document.getElementById(inputId);
    const icon = input.nextElementSibling.querySelector('i');
    
    if (input.type === 'password') {
        input.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        input.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
}

// Show notification
function showNotification(message, type = 'info') {
    // Remove existing notifications
    const existingNotification = document.querySelector('.notification');
    if (existingNotification) {
        existingNotification.remove();
    }
    
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-${getNotificationIcon(type)}"></i>
            <span>${message}</span>
        </div>
        <button class="notification-close" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    // Add styles
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${getNotificationColor(type)};
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        z-index: 9999;
        animation: slideIn 0.3s ease;
        max-width: 400px;
    `;
    
    document.body.appendChild(notification);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.remove();
        }
    }, 5000);
}

function getNotificationIcon(type) {
    const icons = {
        success: 'check-circle',
        error: 'exclamation-circle',
        warning: 'exclamation-triangle',
        info: 'info-circle'
    };
    return icons[type] || 'info-circle';
}

function getNotificationColor(type) {
    const colors = {
        success: '#4ade80',
        error: '#f72585',
        warning: '#fbbf24',
        info: '#4361ee'
    };
    return colors[type] || '#4361ee';
}

// Add CSS animation
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
`;
document.head.appendChild(style);

// ===== FORM VALIDATION =====

// Validate email
function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

// Validate password strength
function validatePassword(password) {
    const minLength = 8;
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumbers = /\d/.test(password);
    
    return password.length >= minLength && hasUpperCase && hasLowerCase && hasNumbers;
}

// ===== AUTHENTICATION HANDLERS =====

// Login form submission
document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const userType = document.getElementById('userType').value;
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            
            // Basic validation
            if (!userType) {
                showNotification('Please select user type', 'warning');
                return;
            }
            
            if (!validateEmail(email)) {
                showNotification('Please enter a valid email address', 'warning');
                return;
            }
            
            if (password.length < 6) {
                showNotification('Password must be at least 6 characters', 'warning');
                return;
            }
            
            // Simulate API call
            showNotification('Logging in...', 'info');
            
            setTimeout(() => {
                // Store user session
                sessionStorage.setItem('isLoggedIn', 'true');
                sessionStorage.setItem('userType', userType);
                sessionStorage.setItem('userEmail', email);
                sessionStorage.setItem('userName', email.split('@')[0]);
                
                showNotification('Login successful!', 'success');
                
                // Redirect based on user type
                setTimeout(() => {
                    if (userType === 'student') {
                        window.location.href = 'student-dashboard.html';
                    } else {
                        window.location.href = 'admin-dashboard.html';
                    }
                }, 1000);
            }, 1500);
        });
    }
    
    // Register form submission
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const registerType = document.getElementById('registerType').value;
            const firstName = document.getElementById('firstName').value;
            const lastName = document.getElementById('lastName').value;
            const email = document.getElementById('registerEmail').value;
            const password = document.getElementById('registerPassword').value;
            const confirmPassword = document.getElementById('confirmPassword').value;
            
            // Validation
            if (!registerType) {
                showNotification('Please select registration type', 'warning');
                return;
            }
            
            if (!firstName || !lastName) {
                showNotification('Please enter your full name', 'warning');
                return;
            }
            
            if (!validateEmail(email)) {
                showNotification('Please enter a valid email address', 'warning');
                return;
            }
            
            if (!validatePassword(password)) {
                showNotification('Password must be at least 8 characters with uppercase, lowercase and number', 'warning');
                return;
            }
            
            if (password !== confirmPassword) {
                showNotification('Passwords do not match', 'error');
                return;
            }
            
            // Simulate API call
            showNotification('Creating account...', 'info');
            
            setTimeout(() => {
                // Store user data
                sessionStorage.setItem('isLoggedIn', 'true');
                sessionStorage.setItem('userType', registerType);
                sessionStorage.setItem('userEmail', email);
                sessionStorage.setItem('userName', `${firstName} ${lastName}`);
                
                showNotification('Registration successful!', 'success');
                
                // Redirect based on user type
                setTimeout(() => {
                    if (registerType === 'student') {
                        window.location.href = 'student-dashboard.html';
                    } else {
                        window.location.href = 'admin-dashboard.html';
                    }
                }, 1000);
            }, 2000);
        });
    }
    
    // Contact form submission
    const contactForm = document.getElementById('contactForm');
    if (contactForm) {
        contactForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const name = this.querySelector('input[type="text"]').value;
            const email = this.querySelector('input[type="email"]').value;
            const message = this.querySelector('textarea').value;
            
            if (!name || !email || !message) {
                showNotification('Please fill in all fields', 'warning');
                return;
            }
            
            showNotification('Message sent successfully! We\'ll get back to you soon.', 'success');
            this.reset();
        });
    }
    
    // Check authentication status
    checkAuthStatus();
});

// Check if user is logged in
function checkAuthStatus() {
    const isLoggedIn = sessionStorage.getItem('isLoggedIn');
    const currentPage = window.location.pathname.split('/').pop();
    
    // Protected pages that require login
    const protectedPages = ['student-dashboard.html', 'admin-dashboard.html'];
    
    if (protectedPages.includes(currentPage) && !isLoggedIn) {
        window.location.href = 'login.html';
        return;
    }
    
    // Redirect authenticated users away from login/register pages
    if ((currentPage === 'login.html' || currentPage === 'register.html') && isLoggedIn) {
        const userType = sessionStorage.getItem('userType');
        if (userType === 'student') {
            window.location.href = 'student-dashboard.html';
        } else {
            window.location.href = 'admin-dashboard.html';
        }
    }
}

// Logout function
function logout() {
    sessionStorage.clear();
    showNotification('Logged out successfully', 'success');
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 1000);
}

// ===== DASHBOARD FUNCTIONS =====

// Load dashboard data
function loadDashboardData() {
    // Simulate loading user data
    const userName = sessionStorage.getItem('userName') || 'Student';
    const userEmail = sessionStorage.getItem('userEmail') || 'student@example.com';
    
    // Update user info in dashboard
    const userElements = document.querySelectorAll('.user-name, #studentName');
    userElements.forEach(el => {
        if (el.id === 'studentName' || el.classList.contains('user-name')) {
            el.textContent = userName;
        }
    });
    
    // Load course data (simulated)
    loadCourses();
    loadAssignments();
    loadRecentActivity();
}

// Load courses (simulated)
function loadCourses() {
    const courses = [
        { id: 1, name: 'Introduction to Programming', instructor: 'Dr. Smith', progress: 75, status: 'Active' },
        { id: 2, name: 'Calculus I', instructor: 'Prof. Johnson', progress: 60, status: 'Active' },
        { id: 3, name: 'Modern Web Development', instructor: 'Ms. Davis', progress: 100, status: 'Completed' },
        { id: 4, name: 'Database Management', instructor: 'Dr. Wilson', progress: 30, status: 'Active' }
    ];
    
    // Update courses in student dashboard
    const coursesGrid = document.querySelector('.courses-grid');
    if (coursesGrid) {
        coursesGrid.innerHTML = courses.map(course => `
            <div class="course-card">
                <div class="course-header">
                    <span class="course-category">${getRandomCategory()}</span>
                    <span class="course-status ${course.status.toLowerCase()}">${course.status}</span>
                </div>
                <div class="course-body">
                    <h3>${course.name}</h3>
                    <p>${course.instructor}</p>
                    <div class="course-progress">
                        <div class="progress-bar">
                            <div class="progress" style="width: ${course.progress}%"></div>
                        </div>
                        <span>${course.progress}% Complete</span>
                    </div>
                </div>
                <div class="course-footer">
                    <div class="course-instructor">
                        <i class="fas fa-user"></i>
                        <span>${course.instructor}</span>
                    </div>
                    <button class="btn ${course.progress === 100 ? 'btn-outline' : 'btn-primary'} btn-sm"
                            onclick="viewCourse(${course.id})">
                        ${course.progress === 100 ? 'View Certificate' : 'Continue'}
                    </button>
                </div>
            </div>
        `).join('');
    }
}

function getRandomCategory() {
    const categories = ['Computer Science', 'Mathematics', 'Web Development', 'Database', 'Programming'];
    return categories[Math.floor(Math.random() * categories.length)];
}

// Load assignments (simulated)
function loadAssignments() {
    const assignments = [
        { id: 1, title: 'Programming Assignment 2', course: 'CS101 - Programming', dueDate: '2024-03-15', status: 'Pending' },
        { id: 2, title: 'Math Problem Set 3', course: 'MATH201 - Calculus', dueDate: '2024-03-18', status: 'Submitted' },
        { id: 3, title: 'Research Paper', course: 'ENG301 - Research Methods', dueDate: '2024-03-20', status: 'Pending' },
        { id: 4, title: 'Web Project', course: 'WEB401 - Web Dev', dueDate: '2024-03-25', status: 'Graded: 85/100' }
    ];
    
    const assignmentsTable = document.querySelector('.table tbody');
    if (assignmentsTable && window.location.pathname.includes('student-dashboard')) {
        assignmentsTable.innerHTML = assignments.map(assignment => `
            <tr>
                <td>
                    <strong>${assignment.title}</strong>
                    <p>${assignment.course}</p>
                </td>
                <td>${assignment.course}</td>
                <td>${assignment.dueDate}</td>
                <td><span class="status-badge ${assignment.status.toLowerCase().includes('pending') ? 'pending' : 
                    assignment.status.toLowerCase().includes('submitted') ? 'submitted' : 'graded'}">${assignment.status}</span></td>
                <td>
                    <button class="btn ${assignment.status === 'Pending' ? 'btn-primary' : 'btn-outline'} btn-sm"
                            onclick="${assignment.status === 'Pending' ? 'submitAssignment(' + assignment.id + ')' : 'viewAssignment(' + assignment.id + ')'}">
                        ${assignment.status === 'Pending' ? 'Submit' : 'View'}
                    </button>
                </td>
            </tr>
        `).join('');
    }
}

// Load recent activity (simulated)
function loadRecentActivity() {
    const activities = [
        { type: 'success', icon: 'user-plus', title: 'New Student Registered', description: 'John Smith registered for CS101 course', time: '10 minutes ago' },
        { type: 'warning', icon: 'file-upload', title: 'Assignment Submitted', description: 'Jane Doe submitted Math Assignment 3', time: '45 minutes ago' },
        { type: 'info', icon: 'book', title: 'New Course Added', description: '"Artificial Intelligence Fundamentals" course published', time: '2 hours ago' },
        { type: 'primary', icon: 'comment', title: 'New Announcement', description: 'System maintenance scheduled for Friday', time: '5 hours ago' }
    ];
    
    const activityList = document.querySelector('.activity-list');
    if (activityList) {
        activityList.innerHTML = activities.map(activity => `
            <div class="activity-item">
                <div class="activity-icon ${activity.type}">
                    <i class="fas fa-${activity.icon}"></i>
                </div>
                <div class="activity-content">
                    <h4>${activity.title}</h4>
                    <p>${activity.description}</p>
                    <span class="activity-time">${activity.time}</span>
                </div>
            </div>
        `).join('');
    }
}

// ===== COURSE & ASSIGNMENT FUNCTIONS =====

function viewCourse(courseId) {
    showNotification(`Opening course ${courseId}...`, 'info');
    // In a real app, this would redirect to the course page
}

function submitAssignment(assignmentId) {
    showNotification(`Preparing to submit assignment ${assignmentId}...`, 'info');
    
    // Show file upload dialog
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.doc,.docx,.txt,.zip';
    
    input.onchange = function(e) {
        const file = e.target.files[0];
        if (file) {
            // Simulate upload
            showNotification(`Uploading ${file.name}...`, 'info');
            
            setTimeout(() => {
                showNotification('Assignment submitted successfully!', 'success');
                // Update assignment status
                const assignmentBtn = document.querySelector(`button[onclick="submitAssignment(${assignmentId})"]`);
                if (assignmentBtn) {
                    assignmentBtn.textContent = 'View';
                    assignmentBtn.className = 'btn btn-outline btn-sm';
                    assignmentBtn.setAttribute('onclick', `viewAssignment(${assignmentId})`);
                    
                    // Update status badge
                    const statusCell = assignmentBtn.closest('tr').querySelector('.status-badge');
                    if (statusCell) {
                        statusCell.textContent = 'Submitted';
                        statusCell.className = 'status-badge submitted';
                    }
                }
            }, 2000);
        }
    };
    
    input.click();
}

function viewAssignment(assignmentId) {
    showNotification(`Viewing assignment ${assignmentId} details...`, 'info');
    // In a real app, this would show assignment details
}

// ===== ADMIN FUNCTIONS =====

// Add new student
function addStudent() {
    const name = prompt('Enter student name:');
    const email = prompt('Enter student email:');
    
    if (name && email) {
        showNotification(`Adding student: ${name} (${email})`, 'info');
        
        setTimeout(() => {
            showNotification('Student added successfully!', 'success');
        }, 1500);
    }
}

// Add new course
function addCourse() {
    const courseCode = prompt('Enter course code:');
    const courseName = prompt('Enter course name:');
    const instructor = prompt('Enter instructor name:');
    
    if (courseCode && courseName && instructor) {
        showNotification(`Adding course: ${courseCode} - ${courseName}`, 'info');
        
        setTimeout(() => {
            showNotification('Course added successfully!', 'success');
        }, 1500);
    }
}

// Delete item with confirmation
function deleteItem(itemType, itemId) {
    if (confirm(`Are you sure you want to delete this ${itemType}?`)) {
        showNotification(`Deleting ${itemType}...`, 'info');
        
        setTimeout(() => {
            showNotification(`${itemType} deleted successfully!`, 'success');
        }, 1500);
    }
}

// ===== UTILITY FUNCTIONS =====

// Format date
function formatDate(date) {
    return new Date(date).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

// Calculate progress percentage
function calculateProgress(completed, total) {
    return total > 0 ? Math.round((completed / total) * 100) : 0;
}

// Generate random ID
function generateId() {
    return Math.random().toString(36).substr(2, 9);
}

// ===== INITIALIZATION =====
document.addEventListener('DOMContentLoaded', function() {
    // Initialize tooltips
    const tooltips = document.querySelectorAll('[title]');
    tooltips.forEach(tooltip => {
        tooltip.addEventListener('mouseenter', function(e) {
            const title = this.getAttribute('title');
            if (title) {
                const tooltipEl = document.createElement('div');
                tooltipEl.className = 'tooltip';
                tooltipEl.textContent = title;
                tooltipEl.style.cssText = `
                    position: absolute;
                    background: var(--dark);
                    color: white;
                    padding: 0.5rem 0.75rem;
                    border-radius: 4px;
                    font-size: 0.75rem;
                    z-index: 10000;
                    white-space: nowrap;
                `;
                document.body.appendChild(tooltipEl);
                
                const rect = this.getBoundingClientRect();
                tooltipEl.style.top = (rect.top - tooltipEl.offsetHeight - 10) + 'px';
                tooltipEl.style.left = (rect.left + rect.width/2 - tooltipEl.offsetWidth/2) + 'px';
                
                this.setAttribute('data-tooltip', title);
                this.removeAttribute('title');
                
                this.addEventListener('mouseleave', function() {
                    tooltipEl.remove();
                    this.setAttribute('title', title);
                }, { once: true });
            }
        });
    });
    
    // Load dashboard data if on dashboard page
    if (window.location.pathname.includes('dashboard')) {
        loadDashboardData();
    }
    
    // Add smooth scrolling for anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            if (targetId !== '#') {
                const targetElement = document.querySelector(targetId);
                if (targetElement) {
                    window.scrollTo({
                        top: targetElement.offsetTop - 80,
                        behavior: 'smooth'
                    });
                }
            }
        });
    });
});

// ===== DROPDOWN MENUS =====
document.addEventListener('DOMContentLoaded', function() {
    // Initialize dropdowns
    const dropdownToggles = document.querySelectorAll('.dropdown-toggle');
    dropdownToggles.forEach(toggle => {
        toggle.addEventListener('click', function(e) {
            e.stopPropagation();
            const dropdown = this.nextElementSibling;
            dropdown.style.display = dropdown.style.display === 'block' ? 'none' : 'block';
        });
    });
    
    // Close dropdowns when clicking outside
    document.addEventListener('click', function() {
        document.querySelectorAll('.dropdown-menu').forEach(menu => {
            menu.style.display = 'none';
        });
    });
});

// ===== THEME TOGGLE =====
function toggleTheme() {
    const body = document.body;
    const currentTheme = body.getAttribute('data-theme');
    
    if (currentTheme === 'dark') {
        body.removeAttribute('data-theme');
        localStorage.setItem('theme', 'light');
        showNotification('Switched to light theme', 'info');
    } else {
        body.setAttribute('data-theme', 'dark');
        localStorage.setItem('theme', 'dark');
        showNotification('Switched to dark theme', 'info');
    }
}

// Load saved theme
window.addEventListener('load', function() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.setAttribute('data-theme', 'dark');
    }
});