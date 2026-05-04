(function () {
    // untuk nama simpanan
    var STORAGE_KEY = 'savedRecipes';
    var WINDOW_NAME_KEY = '__DAPUR_NUSANTARA_SAVED_RECIPES__';
    var FAVORITE_PAGE_PATH = 'simpanan.html';
    // untuk ambil data
    var APP_DATA = window.DAPUR_NUSANTARA_DATA || { categories: [], recipes: [], popular: [] };
    var PLACEHOLDER_IMAGE = APP_DATA.placeholderImage || '';
    // untuk ubah data resep
    var recipeCatalogArray = APP_DATA.recipes.map(function (item) {
        return {
            id: item[0],
            name: item[1],
            image: item[2],
            description: item[3],
            link: item[4],
            difficulty: item[5],
            durationMinutes: item[6],
            categoryId: item[7] || ''
        };
    });

    // untuk ubah data kategori
    var categoryDefinitions = APP_DATA.categories.map(function (item) {
        return { id: item[0], label: item[1], description: item[2] };
    });

    // untuk cari data cepat
    var recipeCatalog = {};
    var categoryCatalog = {};

    recipeCatalogArray.forEach(function (recipe) {
        recipeCatalog[recipe.id] = recipe;
    });

    categoryDefinitions.forEach(function (category) {
        categoryCatalog[category.id] = category;
    });

    // untuk loop node
    function forEachNode(nodeList, callback) {
        Array.prototype.forEach.call(nodeList, callback);
    }

    // untuk amankan teks
    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // untuk ambil query
    function getQueryParam(name) {
        try {
            return new URLSearchParams(window.location.search).get(name) || '';
        } catch (error) {
            return '';
        }
    }

    // untuk ambil id resep
    function getRecipeId(element) {
        return element ? element.getAttribute('data-recipe') : '';
    }

    // untuk cari kotak resep
    function findClosestRecipeElement(element) {
        var currentElement = element;

        while (currentElement && currentElement !== document.body) {
            if (currentElement.getAttribute && currentElement.getAttribute('data-recipe')) {
                return currentElement;
            }

            currentElement = currentElement.parentNode;
        }

        return null;
    }
    // untuk simpanan cadangan
    function readWindowNameStore() {
        if (typeof window.name !== 'string' || window.name.indexOf(WINDOW_NAME_KEY + '=') !== 0) {
            return {};
        }

        try {
            var rawValue = window.name.slice((WINDOW_NAME_KEY + '=').length);
            var parsedValue = JSON.parse(rawValue);
            return parsedValue && typeof parsedValue === 'object' ? parsedValue : {};
        } catch (error) {
            return {};
        }
    }

    // untuk simpan cadangan
    function writeWindowNameStore(savedRecipes) {
        window.name = WINDOW_NAME_KEY + '=' + JSON.stringify(savedRecipes);
    }

    // untuk baca storage
    function readWebStorage(storage) {
        if (!storage) {
            return {};
        }

        try {
            var savedRecipes = JSON.parse(storage.getItem(STORAGE_KEY));
            return savedRecipes && typeof savedRecipes === 'object' ? savedRecipes : {};
        } catch (error) {
            return {};
        }
    }

    // untuk tulis storage
    function writeWebStorage(storage, savedRecipes) {
        if (!storage) {
            return false;
        }

        try {
            storage.setItem(STORAGE_KEY, JSON.stringify(savedRecipes));
            return true;
        } catch (error) {
            return false;
        }
    }

    // untuk gabung simpanan
    function mergeSavedRecipeMaps() {
        var merged = {};
        var sources = Array.prototype.slice.call(arguments);

        sources.forEach(function (source) {
            if (!source || typeof source !== 'object') {
                return;
            }

            Object.keys(source).forEach(function (recipeId) {
                if (recipeCatalog[recipeId]) {
                    merged[recipeId] = source[recipeId];
                }
            });
        });

        return merged;
    }

    // untuk data favorite
    function createSavedRecipeEntry(recipeId) {
        var recipe = recipeCatalog[recipeId];

        if (!recipe) {
            return null;
        }

        return {
            id: recipe.id,
            name: recipe.name,
            image: recipe.image,
            description: recipe.description,
            link: recipe.link,
            difficulty: recipe.difficulty,
            durationMinutes: recipe.durationMinutes,
            categoryId: recipe.categoryId,
            savedAt: new Date().toISOString()
        };
    }

    // untuk ambil favorite dari url
    function getSavedIdsFromQuery() {
        var search = window.location.search ? window.location.search.replace(/^\?/, '') : '';

        if (!search) {
            return [];
        }

        var savedValue = '';

        search.split('&').forEach(function (pair) {
            var parts = pair.split('=');
            var key = parts.shift();

            if (key === 'saved') {
                savedValue = decodeURIComponent(parts.join('='));
            }
        });

        if (!savedValue) {
            return [];
        }

        return savedValue.split(',').filter(function (recipeId) {
            return Boolean(recipeCatalog[recipeId]);
        });
    }

    // untuk ambil semua favorite
    function getSavedRecipes() {
        var savedRecipes = mergeSavedRecipeMaps(
            readWebStorage(typeof localStorage !== 'undefined' ? localStorage : null),
            readWebStorage(typeof sessionStorage !== 'undefined' ? sessionStorage : null),
            readWindowNameStore()
        );

        writeWindowNameStore(savedRecipes);
        writeWebStorage(typeof sessionStorage !== 'undefined' ? sessionStorage : null, savedRecipes);
        return savedRecipes;
    }

    // untuk simpan semua favorite
    function setSavedRecipes(savedRecipes) {
        writeWindowNameStore(savedRecipes);
        var localSaved = writeWebStorage(typeof localStorage !== 'undefined' ? localStorage : null, savedRecipes);
        var sessionSaved = writeWebStorage(typeof sessionStorage !== 'undefined' ? sessionStorage : null, savedRecipes);

        return localSaved || sessionSaved;
    }

    // untuk ambil id favorite
    function getSavedRecipeIds(savedRecipes) {
        return Object.keys(savedRecipes || {}).filter(function (recipeId) {
            return Boolean(recipeCatalog[recipeId]);
        });
    }

    // untuk link favorite
    function buildFavoriteHref(savedIds) {
        return savedIds.length ? FAVORITE_PAGE_PATH + '?saved=' + encodeURIComponent(savedIds.join(',')) : FAVORITE_PAGE_PATH;
    }

    // untuk sinkron favorite
    function syncSavedRecipesFromQuery() {
        var savedIds = getSavedIdsFromQuery();

        if (!savedIds.length) {
            return;
        }

        var savedRecipes = getSavedRecipes();
        var hasChanges = false;

        savedIds.forEach(function (recipeId) {
            if (!savedRecipes[recipeId]) {
                var recipeEntry = createSavedRecipeEntry(recipeId);

                if (recipeEntry) {
                    savedRecipes[recipeId] = recipeEntry;
                    hasChanges = true;
                }
            }
        });

        if (hasChanges) {
            setSavedRecipes(savedRecipes);
        }
    }

    // untuk info resep
    function getRecipeMetaMarkup(recipe, detailView) {
        var difficultyLabel = detailView ? 'Tingkat Kesulitan' : 'Kesulitan';
        var durationLabel = detailView ? 'Durasi Memasak' : 'Waktu';

        return (
            '<div class="recipe-meta' + (detailView ? ' detail-meta' : '') + '">' +
                '<span class="meta-chip">' + difficultyLabel + ': ' + escapeHtml(recipe.difficulty) + '</span>' +
                '<span class="meta-chip">' + durationLabel + ': ' + escapeHtml(recipe.durationMinutes) + ' menit</span>' +
            '</div>'
        );
    }

    // untuk ikon simpan
    function getSaveIconMarkup(isSaved) {
        var iconPath = 'M17.25 21 12 17.25 6.75 21V5.25A1.5 1.5 0 0 1 8.25 3.75h7.5a1.5 1.5 0 0 1 1.5 1.5V21Z';

        if (isSaved) {
            return '<svg class="save-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' + iconPath + '" fill="currentColor"></path></svg>';
        }

        return '<svg class="save-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' + iconPath + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
    }

    // untuk tombol simpan
    function buildSaveButtonMarkup() {
        return '<button class="save-btn" type="button" aria-label="Simpan ke Favorite" title="Simpan ke Favorite">' + getSaveIconMarkup(false) + '</button>';
    }

    // untuk ubah tombol simpan
    function updateButtonState(button, isSaved) {
        if (!button) {
            return;
        }

        button.classList.toggle('saved', isSaved);
        button.innerHTML = getSaveIconMarkup(isSaved);
        button.setAttribute('aria-pressed', String(isSaved));
        button.setAttribute('title', isSaved ? 'Hapus dari Favorite' : 'Simpan ke Favorite');
        button.setAttribute('aria-label', isSaved ? 'Hapus dari Favorite' : 'Simpan ke Favorite');
    }

    // untuk samakan tombol resep
    function syncRecipeButtons(recipeId) {
        var savedRecipes = getSavedRecipes();
        var isSaved = Boolean(savedRecipes[recipeId]);

        forEachNode(document.querySelectorAll('[data-recipe="' + recipeId + '"] .save-btn'), function (button) {
            updateButtonState(button, isSaved);
        });
    }

    // untuk samakan semua tombol
    function syncAllButtons() {
        forEachNode(document.querySelectorAll('[data-recipe]'), function (recipeElement) {
            syncRecipeButtons(getRecipeId(recipeElement));
        });
    }

    // untuk update menu favorite
    function updateFavoriteLinks() {
        var savedIds = getSavedRecipeIds(getSavedRecipes());
        var favoriteHref = buildFavoriteHref(savedIds);
        var countMarkup = '<span class="favorite-count' + (savedIds.length ? '' : ' is-empty') + '">' + savedIds.length + '</span>';

        forEachNode(document.querySelectorAll('nav a[href*="' + FAVORITE_PAGE_PATH + '"]'), function (link) {
            link.setAttribute('href', favoriteHref);
            link.classList.add('favorite-nav-link');
            link.setAttribute('aria-label', savedIds.length ? 'Favorite, ' + savedIds.length + ' resep disimpan' : 'Favorite');
            link.innerHTML = 'Favorite ' + countMarkup;
        });
    }

    // untuk aktifkan tombol simpan
    function prepareSaveButtons() {
        forEachNode(document.querySelectorAll('.save-btn'), function (button) {
            button.setAttribute('type', 'button');
            button.removeAttribute('onclick');

            if (button.getAttribute('data-save-bound') === 'true') {
                return;
            }

            button.setAttribute('data-save-bound', 'true');
            button.addEventListener('click', function (event) {
                var recipeElement = findClosestRecipeElement(button);
                var recipeId = getRecipeId(recipeElement);

                event.preventDefault();
                event.stopPropagation();

                if (!recipeElement || !recipeId) {
                    return;
                }

                toggleSaveRecipe(recipeId);
            });
        });
    }

    // untuk gambar cadangan
    function attachImageFallbacks(scope) {
        var root = scope || document;

        forEachNode(root.querySelectorAll('img'), function (image) {
            if (image.getAttribute('data-fallback-bound') === 'true') {
                return;
            }

            image.setAttribute('data-fallback-bound', 'true');
            image.addEventListener('error', function handleImageError() {
                image.removeEventListener('error', handleImageError);
                image.src = PLACEHOLDER_IMAGE;
            });
        });
    }

    // untuk info kartu
    function enhanceRecipeCards() {
        forEachNode(document.querySelectorAll('[data-recipe]'), function (recipeElement) {
            if (recipeElement.classList.contains('detail')) {
                return;
            }

            var recipe = recipeCatalog[getRecipeId(recipeElement)];
            var content = recipeElement.querySelector('.card-body, .populer-content');

            if (!recipe || !content || content.querySelector('.recipe-meta')) {
                return;
            }

            content.insertAdjacentHTML('beforeend', getRecipeMetaMarkup(recipe, false));
        });
    }

    // untuk info detail
    function enhanceDetailCards() {
        forEachNode(document.querySelectorAll('.card.detail[data-recipe]'), function (detailCard) {
            var recipe = recipeCatalog[getRecipeId(detailCard)];
            var description = detailCard.querySelector('.desc');

            if (!recipe || !description) {
                return;
            }

            var detailMeta = detailCard.querySelector('.detail-meta');

            if (!detailMeta) {
                description.insertAdjacentHTML('afterend', getRecipeMetaMarkup(recipe, true));
                return;
            }

            detailMeta.outerHTML = getRecipeMetaMarkup(recipe, true);
        });
    }

    // untuk buat kartu resep
    function buildListCardMarkup(recipe, variant) {
        var bodyClass = variant === 'popular' ? 'populer-content' : 'card-body';
        var wrapperClass = variant === 'popular' ? 'populer-card' : 'card';
        var badge = variant === 'popular' ? '<span class="badge">Populer</span>' : '';
        var imageBlock = '<img src="' + escapeHtml(recipe.image) + '" alt="' + escapeHtml(recipe.name) + '">';
        var bodyBlock = '<div class="' + bodyClass + '"><h3>' + escapeHtml(recipe.name) + '</h3><p>' + escapeHtml(recipe.description) + '</p></div>';
        var clickableBlock = '<div class="recipe-card-link" onclick="window.location.href=\'' + escapeHtml(recipe.link) + '\'" style="cursor:pointer;">' + imageBlock + bodyBlock + '</div>';

        return '<div class="' + wrapperClass + '" data-recipe="' + escapeHtml(recipe.id) + '">' + badge + buildSaveButtonMarkup() + clickableBlock + '</div>';
    }

    // untuk rapikan hasil render
    function finalizeRenderedRecipes(scope) {
        attachImageFallbacks(scope);
        prepareSaveButtons();
        enhanceRecipeCards();
        syncAllButtons();
        updateFavoriteLinks();
    }

    // untuk resep populer di home
    function renderHomePopularRecipes() {
        var container = document.getElementById('home-popular-recipes');

        if (!container) {
            return;
        }

        renderRecipeCollection(container, APP_DATA.popular || [], 'popular', 'Belum ada resep populer untuk ditampilkan.');
    }

    // untuk tampilkan kumpulan resep
    function renderRecipeCollection(container, recipeIds, variant, emptyMessage) {
        if (!container) {
            return;
        }

        var html = recipeIds.map(function (recipeId) {
            return recipeCatalog[recipeId] ? buildListCardMarkup(recipeCatalog[recipeId], variant) : '';
        }).join('');

        if (!html) {
            container.innerHTML = emptyMessage ? '<p class="empty-state">' + escapeHtml(emptyMessage) + '</p>' : '';
            return;
        }

        container.innerHTML = html;
        finalizeRenderedRecipes(container);
    }

    // untuk semua resep di home
    function renderHomeRecipes() {
        var container = document.getElementById('home-recipes');

        if (!container) {
            return;
        }

        var popularLookup = {};

        (APP_DATA.popular || []).forEach(function (recipeId) {
            popularLookup[recipeId] = true;
        });

        renderRecipeCollection(container, recipeCatalogArray.map(function (recipe) {
            return recipe.id;
        }).filter(function (recipeId) {
            return !popularLookup[recipeId];
        }), 'home', 'Belum ada resep untuk ditampilkan.');
    }

    // untuk halaman populer
    function renderPopularRecipes() {
        var container = document.getElementById('popular-recipes');

        if (!container) {
            return;
        }

        renderRecipeCollection(container, APP_DATA.popular || [], 'popular', 'Belum ada resep populer untuk ditampilkan.');
    }

    // untuk filter kategori
    function getRecipeIdsByCategory(categoryId) {
        return recipeCatalogArray.filter(function (recipe) {
            return recipe.categoryId === categoryId;
        }).map(function (recipe) {
            return recipe.id;
        });
    }

    // untuk tombol kategori aktif
    function setActiveCategoryButton(categoryId) {
        forEachNode(document.querySelectorAll('.category-btn'), function (button) {
            button.classList.toggle('active', button.getAttribute('data-category-id') === categoryId);
        });
    }

    // untuk simpan kategori di url
    function updateCategoryQuery(categoryId) {
        if (!window.history || !window.history.replaceState) {
            return;
        }

        window.history.replaceState({}, '', categoryId ? 'kategori.html?kategori=' + encodeURIComponent(categoryId) : 'kategori.html');
    }

    // untuk tampilan awal kategori
    function toggleCategoryShowcase(showShowcase) {
        var showcase = document.getElementById('category-showcase');

        if (!showcase) {
            return;
        }

        showcase.classList.toggle('is-hidden', !showShowcase);
    }

    // untuk hasil kategori
    function renderCategoryResults(categoryId) {
        var container = document.getElementById('category-recipes');
        var title = document.getElementById('category-result-title');
        var description = document.getElementById('category-description');
        var category = categoryCatalog[categoryId];

        if (!container || !title || !description) {
            return;
        }

        if (!category) {
            title.textContent = 'Pilih kategori terlebih dahulu';
            description.textContent = 'Mau masak apa hari ini? Pilih kategori favoritmu dan temuin resep yang cocok sama mood kamu sekarang 👇';
            container.innerHTML = '';
            setActiveCategoryButton('');
            updateCategoryQuery('');
            toggleCategoryShowcase(true);
            return;
        }

        var recipeIds = getRecipeIdsByCategory(categoryId);
        title.textContent = category.label + ' (' + recipeIds.length + ' resep)';
        description.textContent = category.description;
        renderRecipeCollection(container, recipeIds, 'category', 'Belum ada resep di kategori ini.');
        setActiveCategoryButton(categoryId);
        updateCategoryQuery(categoryId);
        toggleCategoryShowcase(false);
    }

    // untuk halaman kategori
    function renderCategoryPage() {
        var container = document.getElementById('category-list');

        if (!container) {
            return;
        }

        container.innerHTML = categoryDefinitions.map(function (category) {
            return '<button class="category-btn" type="button" data-category-id="' + escapeHtml(category.id) + '">' + escapeHtml(category.label) + '</button>';
        }).join('');

        forEachNode(container.querySelectorAll('.category-btn'), function (button) {
            button.addEventListener('click', function () {
                renderCategoryResults(button.getAttribute('data-category-id'));
            });
        });

        renderCategoryResults(getQueryParam('kategori'));
    }
    // untuk bahan otomatis
    function getDynamicIngredientSections(recipe) {
        var lowerName = recipe.name.toLowerCase();

        if (recipe.categoryId === 'berkuah') {
            return [
                ['Bahan Utama', ['200 gr bahan utama untuk ' + lowerName, '500 ml kaldu atau santan', '2 siung bawang putih', '1 sdt garam', '1/2 sdt merica']],
                ['Pelengkap', ['Bawang goreng secukupnya', 'Daun bawang iris', 'Cabai sesuai selera']]
            ];
        }

        if (recipe.categoryId === 'kue-cemilan') {
            return [
                ['Bahan Utama', ['250 gr bahan utama untuk ' + lowerName, '200 ml santan', '150 gr gula', '1/2 sdt garam', 'Daun pandan secukupnya']],
                ['Pelengkap', ['Kelapa parut atau topping sesuai selera', 'Margarin untuk olesan bila diperlukan']]
            ];
        }

        if (recipe.categoryId === 'lauk') {
            return [
                ['Bahan Utama', ['500 gr bahan utama untuk ' + lowerName, '5 siung bawang merah', '3 siung bawang putih', 'Cabai secukupnya', 'Garam dan gula secukupnya']],
                ['Pelengkap', ['Air secukupnya', 'Daun salam atau serai bila diperlukan']]
            ];
        }

        if (recipe.categoryId === 'snack-kering') {
            return [
                ['Bahan Utama', ['300 gr bahan utama untuk ' + lowerName, '150 gr tepung pendukung', '2 siung bawang putih', '1 sdt garam', 'Air secukupnya']],
                ['Pelengkap', ['Minyak goreng atau alat panggang secukupnya', 'Saus atau sambal sesuai selera']]
            ];
        }

        if (recipe.categoryId === 'minuman-oleh-oleh') {
            return [
                ['Bahan Utama', ['200 gr bahan utama untuk ' + lowerName, '150 gr gula', '500 ml susu, santan, atau air', 'Es batu secukupnya', 'Pandan atau vanili secukupnya']],
                ['Pelengkap', ['Susu kental manis sesuai selera', 'Topping tambahan bila diperlukan']]
            ];
        }

        return [
            ['Bahan Utama', ['Bahan utama untuk ' + lowerName, 'Bumbu dasar secukupnya', 'Garam dan gula secukupnya', 'Air secukupnya']],
            ['Pelengkap', ['Pelengkap sesuai selera', 'Sajikan hangat bersama pendamping favorit']]
        ];
    }

    // untuk langkah otomatis
    function getDynamicSteps(recipe) {
        var lowerName = recipe.name.toLowerCase();

        if (recipe.categoryId === 'minuman-oleh-oleh') {
            return [
                'Siapkan semua bahan utama untuk ' + lowerName + '.',
                'Masak atau olah bahan inti sampai rasa dan teksturnya sesuai.',
                'Tambahkan pemanis dan bahan pelengkap sesuai selera.',
                'Sajikan dingin atau hangat sesuai karakter hidangan.'
            ];
        }

        return [
            'Siapkan semua bahan utama untuk ' + lowerName + '.',
            'Campur atau olah bahan dasar hingga merata dan siap dimasak.',
            'Masak menggunakan teknik yang sesuai sampai matang dan harum.',
            'Koreksi rasa, lalu sajikan ' + lowerName + ' selagi nikmat.'
        ];
    }
    // untuk detail otomatis
    function renderDynamicDetailPage() {
        var card = document.getElementById('dynamic-detail-card');

        if (!card) {
            return;
        }

        var recipe = recipeCatalog[getQueryParam('recipe')];

        if (!recipe) {
            card.innerHTML = '<p class="empty-state">Resep tidak ditemukan.</p><a href="index.html" class="btn">&larr; Kembali ke Home</a>';
            return;
        }

        var sections = getDynamicIngredientSections(recipe);
        var steps = getDynamicSteps(recipe);

        card.className = 'card detail';
        card.setAttribute('data-recipe', recipe.id);
        card.innerHTML =
            '<h1 style="text-align: center;">' + escapeHtml(recipe.name) + '</h1>' +
            '<br>' +
            buildSaveButtonMarkup() +
            '<img src="' + escapeHtml(recipe.image) + '" alt="' + escapeHtml(recipe.name) + '">' +
            '<p class="desc">' + escapeHtml(recipe.description) + '</p>' +
            '<p class="detail-placeholder-note">Halaman detail ini menggunakan template resep yang sama seperti resep lain dan masih dapat dilengkapi lagi kapan saja.</p>' +
            sections.map(function (section) {
                return '<div class="section"><h3>' + escapeHtml(section[0]) + '</h3><ul>' + section[1].map(function (item) {
                    return '<li>' + escapeHtml(item) + '</li>';
                }).join('') + '</ul></div>';
            }).join('') +
            '<div class="section"><h3>Cara Membuat</h3><ol>' + steps.map(function (step) {
                return '<li>' + escapeHtml(step) + '</li>';
            }).join('') + '</ol></div>' +
            '<a href="index.html" class="btn">&larr; Kembali ke Home</a>';

        document.title = recipe.name + ' - Dapur Nusantara';
        attachImageFallbacks(card);
    }

    // untuk halaman favorite
    function renderSavedRecipes() {
        var container = document.getElementById('saved-container');

        if (!container) {
            return;
        }

        var savedRecipes = getSavedRecipes();
        var querySavedIds = getSavedIdsFromQuery();

        querySavedIds.forEach(function (recipeId) {
            if (!savedRecipes[recipeId]) {
                var recipeEntry = createSavedRecipeEntry(recipeId);

                if (recipeEntry) {
                    savedRecipes[recipeId] = recipeEntry;
                }
            }
        });

        setSavedRecipes(savedRecipes);

        var savedRecipeIds = getSavedRecipeIds(savedRecipes).sort(function (firstId, secondId) {
            return new Date(savedRecipes[secondId].savedAt) - new Date(savedRecipes[firstId].savedAt);
        });

        if (!savedRecipeIds.length) {
            container.innerHTML = '<p class="empty-state">Belum ada resep Favorite yang disimpan.</p>';
            updateFavoriteLinks();
            return;
        }

        var html = '<div class="card-container">';

        savedRecipeIds.forEach(function (recipeId) {
            var recipe = recipeCatalog[recipeId] || savedRecipes[recipeId];
            html += '<div class="card-saved" data-recipe="' + escapeHtml(recipeId) + '">' + buildSaveButtonMarkup() + '<div class="recipe-card-link" onclick="window.location.href=\'' + escapeHtml(recipe.link) + '\'" style="cursor:pointer;"><img src="' + escapeHtml(recipe.image) + '" alt="' + escapeHtml(recipe.name) + '"><div class="card-body"><h3>' + escapeHtml(recipe.name) + '</h3><p>' + escapeHtml(recipe.description) + '</p>' + getRecipeMetaMarkup(recipe, false) + '</div></div></div>';
        });

        container.innerHTML = html + '</div>';
        attachImageFallbacks(container);
        prepareSaveButtons();
        syncAllButtons();
        updateFavoriteLinks();
    }

    // untuk simpan favorite
    function toggleSaveRecipe(recipeId) {
        var recipe = recipeCatalog[recipeId];

        if (!recipe) {
            return;
        }

        var savedRecipes = getSavedRecipes();
        var isSaved = Boolean(savedRecipes[recipeId]);

        if (isSaved) {
            delete savedRecipes[recipeId];
        } else {
            savedRecipes[recipeId] = createSavedRecipeEntry(recipeId);
        }

        var storageSaved = setSavedRecipes(savedRecipes);
        syncRecipeButtons(recipeId);
        renderSavedRecipes();
        updateFavoriteLinks();

        if (!storageSaved) {
            alert(recipe.name + (isSaved ? ' dihapus dari Favorite.' : ' ditambahkan ke Favorite.') + ' Data disimpan untuk tab ini.');
            return;
        }

        alert(recipe.name + (isSaved ? ' dihapus dari Favorite' : ' ditambahkan ke Favorite'));
    }

    // untuk dipakai dari html
    window.toggleSaveRecipe = toggleSaveRecipe;
    // untuk mulai semua fungsi
    document.addEventListener('DOMContentLoaded', function () {
        syncSavedRecipesFromQuery();
        renderHomePopularRecipes();
        renderHomeRecipes();
        renderPopularRecipes();
        renderCategoryPage();
        renderDynamicDetailPage();
        enhanceRecipeCards();
        enhanceDetailCards();
        renderSavedRecipes();
        attachImageFallbacks(document);
        prepareSaveButtons();
        syncAllButtons();
        updateFavoriteLinks();
    });
})();
