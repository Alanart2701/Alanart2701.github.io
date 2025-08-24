document.addEventListener('DOMContentLoaded', function() {
    const linkForm = document.getElementById('link-form');
    const linksList = document.getElementById('links-list');
    const playBtn = document.getElementById('play-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const stopBtn = document.getElementById('stop-btn');
    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');
    const themeSwitch = document.getElementById('theme-switch');
    const progressContainer = document.getElementById('progress-container');
    const progressBar = document.getElementById('progress-bar');
    const progressHandle = document.getElementById('progress-handle');
    const currentTimeDisplay = document.getElementById('current-time');
    const durationDisplay = document.getElementById('duration');
    const volumeSlider = document.getElementById('volume-slider');
    const youtubePlayerContainer = document.getElementById('youtube-player');
    const playerStatus = document.getElementById('player-status');
    const thumbnailPreview = document.getElementById('thumbnail-preview');
    const previewTime = document.getElementById('preview-time');
    const handleTooltip = document.getElementById('handle-tooltip');
    const currentThumbnail = document.getElementById('current-thumbnail');
    const trackTitle = document.getElementById('track-title');
    const trackArtist = document.getElementById('track-artist');
    const searchInput = document.getElementById('search-input');
    const repeatBtn = document.getElementById('repeat-btn');
    const shuffleBtn = document.getElementById('shuffle-btn');
    const playModeInfo = document.getElementById('play-mode-info');
    const sortBtn = document.getElementById('sort-btn');
    const sortDropdown = document.getElementById('sort-dropdown');
    const sortOptions = document.querySelectorAll('.sort-option');
    const resultsCount = document.getElementById('results-count');
    const notification = document.getElementById('notification');
    
    let links = JSON.parse(localStorage.getItem('youtubeLinks')) || [];
    let currentPlayingIndex = -1;
    let playerInterval;
    let isDragging = false;
    let currentVideoId = null;
    let repeatMode = 0; // 0: no repeat, 1: repeat all, 2: repeat one
    let shuffleMode = false;
    let filteredLinks = [];
    let currentSort = 'recent';
    let editingLinkId = null;
    let ytPlayer = null;
    let isPlayerReady = false;
    
    // Función para mostrar notificación
    function showNotification(message) {
        notification.textContent = message;
        notification.classList.add('show');
        
        setTimeout(() => {
            notification.classList.remove('show');
        }, 3000);
    }
    
    // Cargar enlaces guardados
    renderLinks();
    
    // Función para inicializar el reproductor de YouTube
    window.onYouTubeIframeAPIReady = function() {
        console.log("YouTube API está lista");
        isPlayerReady = true;
        playerStatus.textContent = 'Reproductor listo. Selecciona un video.';
    };
    
    function initYouTubePlayer(videoId) {
        if (!isPlayerReady) {
            showNotification("El reproductor aún no está listo. Por favor espera...");
            return null;
        }
        
        // Destruir el reproductor anterior si existe
        if (ytPlayer && typeof ytPlayer.destroy === 'function') {
            ytPlayer.destroy();
        }
        
        playerStatus.innerHTML = '<span class="loading"></span> Inicializando reproductor...';
        
        try {
            ytPlayer = new YT.Player('youtube-player', {
                height: '0',
                width: '0',
                videoId: videoId,
                playerVars: {
                    'playsinline': 1,
                    'controls': 0,
                    'rel': 0,
                    'modestbranding': 1,
                    'autoplay': 1,
                    'enablejsapi': 1
                },
                events: {
                    'onReady': onPlayerReady,
                    'onStateChange': onPlayerStateChange,
                    'onError': onPlayerError
                }
            });
            
            return ytPlayer;
        } catch (error) {
            console.error("Error al inicializar el reproductor:", error);
            playerStatus.textContent = 'Error al cargar el reproductor';
            return null;
        }
    }
    
    function onPlayerReady(event) {
        console.log("Reproductor de YouTube listo");
        playerStatus.textContent = 'Reproduciendo...';
        
        // Ajustar el volumen inicial
        event.target.setVolume(70);
        event.target.playVideo();
    }
    
    function onPlayerError(event) {
        console.error("Error en el reproductor:", event.data);
        playerStatus.textContent = 'Error al reproducir el video';
        showNotification('Error al reproducir el video. Intenta con otro enlace.');
    }
    
    function onPlayerStateChange(event) {
        // Actualizar la interfaz según el estado del reproductor
        if (event.data == YT.PlayerState.PLAYING) {
            playBtn.disabled = true;
            pauseBtn.disabled = false;
            playerStatus.textContent = 'Reproduciendo';
            
            // Iniciar actualización de la barra de progreso
            clearInterval(playerInterval);
            playerInterval = setInterval(updateProgress, 100);
        } else if (event.data == YT.PlayerState.PAUSED) {
            playBtn.disabled = false;
            pauseBtn.disabled = true;
            playerStatus.textContent = 'Pausado';
            clearInterval(playerInterval);
        } else if (event.data == YT.PlayerState.ENDED) {
            playBtn.disabled = false;
            pauseBtn.disabled = true;
            playerStatus.textContent = 'Finalizado';
            clearInterval(playerInterval);
            progressBar.style.width = '0%';
            progressHandle.style.left = '0%';
            currentTimeDisplay.textContent = '0:00';
            
            // Manejar la reproducción según el modo seleccionado
            handlePlaybackEnd();
        } else if (event.data == YT.PlayerState.BUFFERING) {
            playerStatus.innerHTML = '<span class="loading"></span> Cargando...';
        } else if (event.data == YT.PlayerState.CUED) {
            playerStatus.textContent = 'Video listo para reproducir';
        }
    }
    
    function handlePlaybackEnd() {
        if (repeatMode === 2) {
            // Repetir la misma canción
            setTimeout(() => playLink(currentPlayingIndex), 1000);
            return;
        }
        
        let nextIndex;
        
        if (shuffleMode) {
            // Modo aleatorio
            do {
                nextIndex = Math.floor(Math.random() * filteredLinks.length);
            } while (nextIndex === currentPlayingIndex && filteredLinks.length > 1);
        } else {
            // Modo orden normal
            nextIndex = currentPlayingIndex + 1;
            
            if (nextIndex >= filteredLinks.length) {
                if (repeatMode === 1) {
                    // Repetir toda la lista
                    nextIndex = 0;
                } else {
                    // No repetir, detener la reproducción
                    return;
                }
            }
        }
        
        // Reproducir la siguiente canción
        if (nextIndex !== undefined && nextIndex < filteredLinks.length) {
            setTimeout(() => playLink(nextIndex), 500);
        }
    }
    
    function updateProgress() {
        if (!ytPlayer || !ytPlayer.getCurrentTime || isDragging) return;
        
        const currentTime = ytPlayer.getCurrentTime();
        const duration = ytPlayer.getDuration();
        
        if (duration > 0) {
            // Actualizar barra de progreso
            const progressPercent = (currentTime / duration) * 100;
            progressBar.style.width = `${progressPercent}%`;
            progressHandle.style.left = `${progressPercent}%`;
            
            // Actualizar tiempos
            currentTimeDisplay.textContent = formatTime(currentTime);
            durationDisplay.textContent = formatTime(duration);
            
            // Actualizar tooltip
            handleTooltip.textContent = formatTime(currentTime);
        }
    }
    
    // Manejar envío del formulario
    linkForm.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const title = document.getElementById('title').value;
        const url = document.getElementById('url').value;
        
        // Validar URL de YouTube
        if (!isValidYouTubeUrl(url)) {
            showNotification('Por favor, ingresa una URL válida de YouTube');
            return;
        }
        
        // Extraer ID del video
        const videoId = extractVideoId(url);
        if (!videoId) {
            showNotification('No se pudo extraer el ID del video de YouTube');
            return;
        }
        
        // Agregar enlace a la lista
        const newLink = {
            id: Date.now(),
            title: title,
            url: url,
            videoId: videoId,
            dateAdded: new Date().toISOString()
        };
        
        links.push(newLink);
        saveLinks();
        renderLinks();
        
        // Mostrar notificación y limpiar formulario
        showNotification('Enlace guardado correctamente');
        linkForm.reset();
    });
    
    // Cambiar tema
    themeSwitch.addEventListener('click', function() {
        document.body.classList.toggle('dark-mode');
        
        if (document.body.classList.contains('dark-mode')) {
            themeSwitch.innerHTML = '<i class="fas fa-sun"></i><span>Modo Claro</span>';
        } else {
            themeSwitch.innerHTML = '<i class="fas fa-moon"></i><span>Modo Oscuro</span>';
        }
    });
    
    // Buscar enlaces
    searchInput.addEventListener('input', function() {
        renderLinks();
    });
    
    // Mostrar/ocultar menú de ordenamiento
    sortBtn.addEventListener('click', function(e) {
        sortDropdown.classList.toggle('show');
        e.stopPropagation();
    });
    
    // Cerrar menú de ordenamiento al hacer clic fuera
    document.addEventListener('click', function() {
        sortDropdown.classList.remove('show');
    });
    
    // Prevenir que el menú se cierre al hacer clic en él
    sortDropdown.addEventListener('click', function(e) {
        e.stopPropagation();
    });
    
    // Seleccionar opción de ordenamiento
    sortOptions.forEach(option => {
        option.addEventListener('click', function() {
            const sortType = this.getAttribute('data-sort');
            setSorting(sortType);
            sortDropdown.classList.remove('show');
        });
    });
    
    // Modo de repetición
    repeatBtn.addEventListener('click', function() {
        repeatMode = (repeatMode + 1) % 3;
        updateRepeatButton();
        updatePlayModeInfo();
    });
    
    // Modo aleatorio
    shuffleBtn.addEventListener('click', function() {
        shuffleMode = !shuffleMode;
        updateShuffleButton();
        updatePlayModeInfo();
    });
    
    function setSorting(sortType) {
        currentSort = sortType;
        
        // Actualizar la interfaz
        sortOptions.forEach(option => {
            option.classList.remove('active');
            if (option.getAttribute('data-sort') === sortType) {
                option.classList.add('active');
            }
        });
        
        // Re-renderizar la lista
        renderLinks();
    }
    
    function updateRepeatButton() {
        repeatBtn.classList.remove('active');
        repeatBtn.innerHTML = '<i class="fas fa-redo"></i>';
        
        if (repeatMode === 1) {
            repeatBtn.classList.add('active');
        } else if (repeatMode === 2) {
            repeatBtn.classList.add('active');
            repeatBtn.innerHTML = '<i class="fas fa-redo"></i>1';
        }
    }
    
    function updateShuffleButton() {
        shuffleBtn.classList.toggle('active', shuffleMode);
    }
    
    function updatePlayModeInfo() {
        let modeText = '';
        
        if (repeatMode === 1) {
            modeText += 'Repetir toda la lista';
        } else if (repeatMode === 2) {
            modeText += 'Repetir canción actual';
        }
        
        if (shuffleMode) {
            if (modeText) modeText += ' • ';
            modeText += 'Modo aleatorio';
        }
        
        playModeInfo.textContent = modeText;
    }
    
    // Función para ordenar enlaces
    function sortLinks(linksToSort) {
        const sortedLinks = [...linksToSort];
        
        switch(currentSort) {
            case 'recent':
                return sortedLinks.sort((a, b) => new Date(b.dateAdded || b.id) - new Date(a.dateAdded || a.id));
            case 'oldest':
                return sortedLinks.sort((a, b) => new Date(a.dateAdded || a.id) - new Date(b.dateAdded || b.id));
            case 'az':
                return sortedLinks.sort((a, b) => a.title.localeCompare(b.title));
            case 'za':
                return sortedLinks.sort((a, b) => b.title.localeCompare(a.title));
            default:
                return sortedLinks;
        }
    }
    
    // Función para renderizar enlaces
    function renderLinks() {
        const searchTerm = searchInput.value.toLowerCase();
        
        // Filtrar enlaces según el término de búsqueda
        filteredLinks = links.filter(link => 
            link.title.toLowerCase().includes(searchTerm) || 
            link.url.toLowerCase().includes(searchTerm)
        );
        
        // Ordenar enlaces
        filteredLinks = sortLinks(filteredLinks);
        
        // Actualizar contador de resultados
        updateResultsCount();
        
        if (filteredLinks.length === 0) {
            if (searchTerm) {
                linksList.innerHTML = '<div class="no-links">No se encontraron enlaces que coincidan con la búsqueda.</div>';
            } else {
                linksList.innerHTML = '<div class="no-links">No hay enlaces guardados. Agrega tu primer enlace de YouTube.</div>';
            }
            return;
        }
        
        linksList.innerHTML = '';
        filteredLinks.forEach((link, index) => {
            const linkElement = document.createElement('div');
            linkElement.classList.add('link-item');
            
            if (editingLinkId === link.id) {
                // Modo edición
                linkElement.innerHTML = `
                    <div class="link-info">
                        <input type="text" class="edit-title-input" value="${link.title}" data-id="${link.id}">
                        <div class="link-url">${link.url}</div>
                        <div class="edit-actions">
                            <button class="btn-edit save-edit-btn" data-id="${link.id}">
                                <i class="fas fa-check"></i> Guardar
                            </button>
                            <button class="btn-delete cancel-edit-btn" data-id="${link.id}">
                                <i class="fas fa-times"></i> Cancelar
                            </button>
                        </div>
                    </div>
                    <div class="link-actions">
                        <button class="btn-play" data-id="${link.id}">
                            <i class="fas fa-play"></i>
                        </button>
                        <button class="btn-delete" data-id="${link.id}">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                `;
            } else {
                // Modo visualización normal
                linkElement.innerHTML = `
                    <div class="link-info">
                        <div class="link-title ${editingLinkId === link.id ? 'editing' : ''}" data-id="${link.id}">${link.title}</div>
                        <div class="link-url">${link.url}</div>
                    </div>
                    <div class="link-actions">
                        <button class="btn-play" data-id="${link.id}">
                            <i class="fas fa-play"></i>
                        </button>
                        <button class="btn-edit" data-id="${link.id}">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-delete" data-id="${link.id}">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                `;
            }
            
            linksList.appendChild(linkElement);
        });
        
        // Agregar event listeners a los botones
        addEventListenersToButtons();
    }
    
    function addEventListenersToButtons() {
        // Botón de reproducción
        document.querySelectorAll('.btn-play').forEach(btn => {
            btn.addEventListener('click', function() {
                const linkId = this.getAttribute('data-id');
                const filteredIndex = filteredLinks.findIndex(l => l.id == linkId);
                playLink(filteredIndex);
            });
        });
        
        // Botón de edición
        document.querySelectorAll('.btn-edit:not(.save-edit-btn)').forEach(btn => {
            btn.addEventListener('click', function() {
                const linkId = this.getAttribute('data-id');
                startEditing(linkId);
            });
        });
        
        // Botón de guardar edición
        document.querySelectorAll('.save-edit-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const linkId = this.getAttribute('data-id');
                saveEdit(linkId);
            });
        });
        
        // Botón de cancelar edición
        document.querySelectorAll('.cancel-edit-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                cancelEdit();
            });
        });
        
        // Hacer clic en el título para editar
        document.querySelectorAll('.link-title:not(.editing)').forEach(title => {
            title.addEventListener('click', function() {
                const linkId = this.getAttribute('data-id');
                startEditing(linkId);
            });
        });
        
        // Botón de eliminar
        document.querySelectorAll('.btn-delete:not(.cancel-edit-btn)').forEach(btn => {
            btn.addEventListener('click', function() {
                const linkId = this.getAttribute('data-id');
                deleteLink(linkId);
            });
        });
    }
    
    function startEditing(linkId) {
        editingLinkId = parseInt(linkId);
        renderLinks();
        
        // Enfocar el campo de edición
        const editInput = document.querySelector('.edit-title-input');
        if (editInput) {
            editInput.focus();
            editInput.select();
        }
    }
    
    function saveEdit(linkId) {
        const editInput = document.querySelector('.edit-title-input');
        if (!editInput) return;
        
        const newTitle = editInput.value.trim();
        
        if (!newTitle) {
            showNotification('El título no puede estar vacío');
            return;
        }
        
        // Actualizar el título en los enlaces
        const linkIndex = links.findIndex(l => l.id == linkId);
        if (linkIndex !== -1) {
            links[linkIndex].title = newTitle;
            saveLinks();
            
            // Si es el enlace actualmente reproduciéndose, actualizar la UI
            if (currentPlayingIndex !== -1 && filteredLinks[currentPlayingIndex] && filteredLinks[currentPlayingIndex].id == linkId) {
                trackTitle.textContent = newTitle;
            }
            
            showNotification('Título actualizado correctamente');
        }
        
        editingLinkId = null;
        renderLinks();
    }
    
    function cancelEdit() {
        editingLinkId = null;
        renderLinks();
    }
    
    function updateResultsCount() {
        if (filteredLinks.length === 0) {
            resultsCount.textContent = '';
            return;
        }
        
        const totalText = links.length === 1 ? 'canción' : 'canciones';
        const filteredText = filteredLinks.length === 1 ? 'resultado' : 'resultados';
        
        if (filteredLinks.length === links.length) {
            resultsCount.textContent = `${links.length} ${totalText}`;
        } else {
            resultsCount.textContent = `${filteredLinks.length} ${filteredText} de ${links.length} ${totalText}`;
        }
    }
    
    // Función para guardar enlaces en localStorage
    function saveLinks() {
        localStorage.setItem('youtubeLinks', JSON.stringify(links));
    }
    
    // Función para eliminar enlace
    function deleteLink(id) {
        if (confirm('¿Estás seguro de que quieres eliminar este enlace?')) {
            const originalIndex = links.findIndex(link => link.id == id);
            
            links = links.filter(link => link.id != id);
            saveLinks();
            renderLinks();
            
            // Si el enlace eliminado era el que se estaba reproduciendo, detener la reproducción
            if (currentPlayingIndex !== -1 && filteredLinks[currentPlayingIndex] && filteredLinks[currentPlayingIndex].id == id) {
                stopAudio();
            }
            
            showNotification('Enlace eliminado correctamente');
        }
    }
    
    // Función para validar URL de YouTube
    function isValidYouTubeUrl(url) {
        const pattern = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.?be)\/.+$/;
        return pattern.test(url);
    }
    
    // Función para extraer ID de video de YouTube
    function extractVideoId(url) {
        const regExp = /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
        const match = url.match(regExp);
        return (match && match[7].length === 11) ? match[7] : false;
    }
    
    // Función para reproducir un enlace
    function playLink(filteredIndex) {
        if (filteredIndex < 0 || filteredIndex >= filteredLinks.length) return;
        
        currentPlayingIndex = filteredIndex;
        const link = filteredLinks[filteredIndex];
        currentVideoId = link.videoId;
        
        playerStatus.innerHTML = '<span class="loading"></span> Cargando audio...';
        
        // Inicializar el reproductor de YouTube
        const player = initYouTubePlayer(link.videoId);
        
        if (player) {
            // Actualizar la información de la pista
            trackTitle.textContent = link.title;
            trackArtist.textContent = "YouTube Audio";
            
            // Actualizar la miniatura
            updateThumbnail(link.videoId);
            
            // Mostrar controles de reproducción
            playBtn.disabled = true;
            pauseBtn.disabled = false;
            stopBtn.disabled = false;
            
            showNotification(`Reproduciendo: ${link.title}`);
        } else {
            showNotification("Error al inicializar el reproductor. Recarga la página.");
        }
    }
    
    // Función para actualizar la miniatura
    function updateThumbnail(videoId) {
        if (!videoId) return;
        
        // Crear miniatura de YouTube (calidad media)
        const thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
        
        // Pre-cargar la imagen
        const img = new Image();
        img.onload = function() {
            currentThumbnail.innerHTML = `<img src="${thumbnailUrl}" alt="Miniatura">`;
            thumbnailPreview.innerHTML = `
                <img src="${thumbnailUrl}" alt="Miniatura">
                <div class="time" id="preview-time">0:00</div>
            `;
        };
        img.onerror = function() {
            currentThumbnail.innerHTML = `<img src="https://i.ytimg.com/vi/placeholder/mqdefault.jpg" alt="Miniatura no disponible">`;
        };
        img.src = thumbnailUrl;
    }
    
    // Controles de audio
    playBtn.addEventListener('click', function() {
        if (ytPlayer && ytPlayer.playVideo) {
            ytPlayer.playVideo();
            playBtn.disabled = true;
            pauseBtn.disabled = false;
        }
    });
    
    pauseBtn.addEventListener('click', function() {
        if (ytPlayer && ytPlayer.pauseVideo) {
            ytPlayer.pauseVideo();
            playBtn.disabled = false;
            pauseBtn.disabled = true;
        }
    });
    
    stopBtn.addEventListener('click', stopAudio);
    
    prevBtn.addEventListener('click', function() {
        if (shuffleMode) {
            // En modo aleatorio, obtener un índice aleatorio diferente
            let newIndex;
            do {
                newIndex = Math.floor(Math.random() * filteredLinks.length);
            } while (newIndex === currentPlayingIndex && filteredLinks.length > 1);
            
            playLink(newIndex);
        } else if (currentPlayingIndex > 0) {
            playLink(currentPlayingIndex - 1);
        } else if (repeatMode === 1) {
            // Si está en modo repetir toda la lista, ir al último
            playLink(filteredLinks.length - 1);
        }
    });
    
    nextBtn.addEventListener('click', function() {
        if (shuffleMode) {
            // En modo aleatorio, obtener un índice aleatorio diferente
            let newIndex;
            do {
                newIndex = Math.floor(Math.random() * filteredLinks.length);
            } while (newIndex === currentPlayingIndex && filteredLinks.length > 1);
            
            playLink(newIndex);
        } else if (currentPlayingIndex < filteredLinks.length - 1) {
            playLink(currentPlayingIndex + 1);
        } else if (repeatMode === 1) {
            // Si está en modo repetir toda la lista, volver al primero
            playLink(0);
        }
    });
    
    function stopAudio() {
        if (ytPlayer && ytPlayer.stopVideo) {
            ytPlayer.stopVideo();
            playBtn.disabled = false;
            pauseBtn.disabled = true;
            trackTitle.textContent = 'Selecciona un video para escucharlo';
            trackArtist.textContent = 'Artista desconocido';
            progressBar.style.width = '0%';
            progressHandle.style.left = '0%';
            currentTimeDisplay.textContent = '0:00';
            playerStatus.textContent = 'Detenido';
            clearInterval(playerInterval);
            
            showNotification('Reproducción detenida');
        }
    }
    
    // Implementación de barra de progreso arrastrable como YouTube
    progressContainer.addEventListener('click', function(e) {
        if (!ytPlayer || !ytPlayer.getDuration) return;
        
        const rect = this.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const width = rect.width;
        
        const duration = ytPlayer.getDuration();
        const newTime = (clickX / width) * duration;
        ytPlayer.seekTo(newTime, true);
    });
    
    // Hacer la barra de progreso arrastrable
    progressHandle.addEventListener('mousedown', function(e) {
        isDragging = true;
        progressHandle.classList.add('dragging');
        document.addEventListener('mousemove', dragProgress);
        document.addEventListener('mouseup', stopDrag);
        e.preventDefault();
    });
    
    progressContainer.addEventListener('mousedown', function(e) {
        isDragging = true;
        progressHandle.classList.add('dragging');
        document.addEventListener('mousemove', dragProgress);
        document.addEventListener('mouseup', stopDrag);
        
        // Actualizar posición inmediatamente
        const rect = this.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const width = rect.width;
        
        const progressPercent = Math.min(Math.max((clickX / width) * 100, 0), 100);
        progressBar.style.width = `${progressPercent}%`;
        progressHandle.style.left = `${progressPercent}%`;
        
        e.preventDefault();
    });
    
    function dragProgress(e) {
        if (!isDragging || !ytPlayer || !ytPlayer.getDuration) return;
        
        const rect = progressContainer.getBoundingClientRect();
        let xPos = e.clientX - rect.left;
        xPos = Math.max(0, Math.min(xPos, rect.width));
        
        const progressPercent = (xPos / rect.width) * 100;
        progressBar.style.width = `${progressPercent}%`;
        progressHandle.style.left = `${progressPercent}%`;
        
        // Actualizar el tiempo actual visualmente
        const duration = ytPlayer.getDuration();
        const newTime = (xPos / rect.width) * duration;
        currentTimeDisplay.textContent = formatTime(newTime);
        handleTooltip.textContent = formatTime(newTime);
    }
    
    function stopDrag(e) {
        if (!isDragging || !ytPlayer || !ytPlayer.getDuration) return;
        
        isDragging = false;
        progressHandle.classList.remove('dragging');
        document.removeEventListener('mousemove', dragProgress);
        document.removeEventListener('mouseup', stopDrag);
        
        // Actualizar la posición del reproductor
        const rect = progressContainer.getBoundingClientRect();
        let xPos = e.clientX - rect.left;
        xPos = Math.max(0, Math.min(xPos, rect.width));
        
        const duration = ytPlayer.getDuration();
        const newTime = (xPos / rect.width) * duration;
        ytPlayer.seekTo(newTime, true);
    }
    
    // Mostrar miniatura al mover el mouse sobre la barra de progreso
    progressContainer.addEventListener('mousemove', function(e) {
        if (!ytPlayer || !ytPlayer.getDuration || !currentVideoId) return;
        
        const rect = this.getBoundingClientRect();
        const xPos = e.clientX - rect.left;
        const width = rect.width;
        
        // Calcular la posición porcentual
        const percent = Math.min(Math.max(xPos / width, 0), 1);
        
        // Posicionar la miniatura
        thumbnailPreview.style.left = `${percent * 100}%`;
        
        // Calcular el tiempo correspondiente
        const duration = ytPlayer.getDuration() || 100;
        const time = percent * duration;
        
        // Actualizar el tiempo en la miniatura
        previewTime.textContent = formatTime(time);
        
        // Mostrar la miniatura
        thumbnailPreview.style.opacity = '1';
    });
    
    progressContainer.addEventListener('mouseleave', function() {
        thumbnailPreview.style.opacity = '0';
    });
    
    progressContainer.addEventListener('mouseenter', function() {
        if (currentVideoId) {
            thumbnailPreview.style.opacity = '1';
        }
    });
    
    // Control de volumen
    volumeSlider.addEventListener('input', function() {
        if (ytPlayer && ytPlayer.setVolume) {
            ytPlayer.setVolume(this.value);
        }
    });
    
    // Formatear tiempo en minutos:segundos
    function formatTime(seconds) {
        if (isNaN(seconds)) return "0:00";
        
        const minutes = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
    }
    
    // Inicializar botones
    updateRepeatButton();
    updateShuffleButton();
    setSorting('recent');
    
    // Precargar la API de YouTube
    if (typeof YT === 'undefined' || typeof YT.Player === 'undefined') {
        // Si la API no está cargada, forzar la carga
        const tag = document.createElement('script');
        tag.src = "https://www.youtube.com/iframe_api";
        const firstScriptTag = document.getElementsByTagName('script')[0];
        firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    } else {
        // Si la API ya está cargada
        isPlayerReady = true;
        playerStatus.textContent = 'Reproductor listo. Selecciona un video.';
    }
});