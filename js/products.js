
/* ========================================
   UMBRA — DYNAMIC COLLECTION
   Developed by Velora Studio
======================================== */

(() => {

    "use strict";

    const grid = document.getElementById("productGrid");

    const db = window.UmbraCatalog;

    if (!grid || !db) return;

    const money = new Intl.NumberFormat("es-MX", {
        style: "currency",
        currency: "MXN"
    });

    let cardUrls = [];
    let galleryUrls = new Map();

    let selectedProduct = null;
    let selectedSize = null;

    let currentViews = [];
    let currentView = 0;

    let opener = null;
    let previousOverflow = "";

    let lastSignature = null;
    let loadSequence = 0;

    /* ========================================
       FUNCIONES GENERALES
    ======================================== */

    function createElement(tag, className, text) {

        const element = document.createElement(tag);

        if (className) {

            element.className = className;

        }

        if (text !== undefined) {

            element.textContent = text;

        }

        return element;

    }

    function getViews(product) {

        return db.PHOTOS

            .filter((photo) => {

                return product.photos?.[photo.key];

            })

            .map((photo) => ({

                label: photo.label,

                file: product.photos[photo.key]

            }));

    }

    /* ========================================
       ADMINISTRAR FOTOGRAFÍAS
    ======================================== */

    function releaseCardUrls() {

        cardUrls.forEach((url) => {

            URL.revokeObjectURL(url);

        });

        cardUrls = [];

    }

    function releaseGalleryUrls() {

        galleryUrls.forEach((url) => {

            URL.revokeObjectURL(url);

        });

        galleryUrls.clear();

    }

    function createPhoto(view, name, gallery = false) {

        const frame = createElement(
            "div",
            "umbra-photo"
        );

        const image = createElement("img");

        let url;

        if (gallery) {

            if (!galleryUrls.has(view.file)) {

                galleryUrls.set(
                    view.file,
                    URL.createObjectURL(view.file)
                );

            }

            url = galleryUrls.get(view.file);

        } else {

            url = URL.createObjectURL(view.file);

            cardUrls.push(url);

            image.loading = "lazy";

        }

        image.src = url;

        image.alt = name + " — " + view.label;

        image.draggable = false;

        frame.append(image);

        return frame;

    }

    /* ========================================
       VENTANA DE PRODUCTO
    ======================================== */

    const dialog = document.createElement("dialog");

    dialog.className = "umbra-dialog";

    dialog.setAttribute(
        "aria-labelledby",
        "umbra-product-title"
    );

    dialog.innerHTML = `

        <div class="umbra-dialog-head">

            <span>UMBRA / DROP 001</span>

            <button
                type="button"
                class="umbra-close"
                aria-label="Cerrar producto"
            >
                ×
            </button>

        </div>

        <div class="umbra-dialog-body">

            <div class="umbra-gallery">

                <div class="umbra-main-view">

                    <div class="umbra-view-name"></div>

                    <button
                        type="button"
                        class="umbra-prev"
                        aria-label="Vista anterior"
                    >
                        ‹
                    </button>

                    <button
                        type="button"
                        class="umbra-next"
                        aria-label="Vista siguiente"
                    >
                        ›
                    </button>

                </div>

                <div
                    class="umbra-thumbs"
                    aria-label="Fotografías del producto"
                ></div>

            </div>

            <div class="umbra-info">

                <p class="umbra-drop">
                    CHAPTER 001 — THE ORIGIN
                </p>

                <h2 id="umbra-product-title"></h2>

                <p class="umbra-color">

                    <span class="umbra-color-dot"></span>

                    <span class="umbra-color-name"></span>

                </p>

                <p class="umbra-price"></p>

                <p class="umbra-description"></p>

                <fieldset
                    class="umbra-size-group"
                    aria-labelledby="umbra-size-label"
                >

                    <div class="umbra-size-title">

                        <span id="umbra-size-label">
                            Selecciona tu talla
                        </span>

                        <span
                            class="umbra-selected"
                            aria-live="polite"
                        >
                            Sin seleccionar
                        </span>

                    </div>

                    <div class="umbra-sizes"></div>

                </fieldset>

                <button
                    type="button"
                    class="umbra-add"
                    disabled
                >

                    Agregar al carrito

                    <span>↗</span>

                </button>

                <p
                    class="umbra-feedback"
                    role="status"
                ></p>

            </div>

        </div>

    `;

    document.body.append(dialog);

    const $ = (selector) => dialog.querySelector(selector);

    const mainView = $(".umbra-main-view");

    const thumbs = $(".umbra-thumbs");

    const sizeGroup = $(".umbra-sizes");

    const addButton = $(".umbra-add");

    const feedback = $(".umbra-feedback");

    /* ========================================
       CAMBIAR FOTOGRAFÍA
    ======================================== */

    function setView(index) {

        if (!currentViews.length) return;

        currentView = (
            index + currentViews.length
        ) % currentViews.length;

        const view = currentViews[currentView];

        mainView.querySelector(
            ".umbra-photo"
        )?.remove();

        mainView.prepend(

            createPhoto(
                view,
                selectedProduct.name,
                true
            )

        );

        $(".umbra-view-name").textContent =
            view.label +
            " / " +
            (currentView + 1) +
            " de " +
            currentViews.length;

        [...thumbs.children].forEach((button, index) => {

            button.setAttribute(
                "aria-pressed",
                String(index === currentView)
            );

        });

    }

    /* ========================================
       SELECCIONAR TALLA
    ======================================== */

    function selectSize(item) {

        if (item.stock < 1) return;

        selectedSize = item;

        [...sizeGroup.children].forEach((button) => {

            button.setAttribute(
                "aria-pressed",
                String(button.textContent === item.size)
            );

        });

        $(".umbra-selected").textContent =
            "Talla " + item.size;

        addButton.disabled = false;

        feedback.textContent = "";

    }

    /* ========================================
       ABRIR PRODUCTO
    ======================================== */

    function openProduct(product, trigger) {

        releaseGalleryUrls();

        selectedProduct = product;

        currentViews = getViews(product);

        selectedSize = null;

        opener = trigger;

        $("#umbra-product-title").textContent =
            product.name;

        $(".umbra-color-name").textContent =
            product.color || "";

        $(".umbra-color").hidden = !product.color;

        $(".umbra-price").textContent =
            product.price === null
                ? ""
                : money.format(product.price);

        $(".umbra-price").hidden =
            product.price === null;

        $(".umbra-description").textContent =
            product.description || "";

        $(".umbra-description").hidden =
            !product.description;

        $(".umbra-selected").textContent =
            "Sin seleccionar";

        addButton.disabled = true;

        const available = product.sizes.some(
            (item) => item.stock > 0
        );

        feedback.textContent = available
            ? ""
            : "Esta prenda se encuentra agotada.";

        /* Fotografías */

        thumbs.replaceChildren();

        thumbs.style.setProperty(
            "--view-count",
            currentViews.length
        );

        currentViews.forEach((view, index) => {

            const button = createElement(
                "button",
                "umbra-thumb"
            );

            button.type = "button";

            button.setAttribute(
                "aria-label",
                "Mostrar vista " + view.label.toLowerCase()
            );

            button.setAttribute(
                "aria-pressed",
                "false"
            );

            button.append(

                createPhoto(
                    view,
                    product.name,
                    true
                ),

                createElement(
                    "span",
                    "",
                    view.label
                )

            );

            button.addEventListener("click", () => {

                setView(index);

            });

            thumbs.append(button);

        });

        /* Tallas disponibles */

        sizeGroup.replaceChildren();

        product.sizes.forEach((item) => {

            const button = createElement(
                "button",
                "umbra-size",
                item.size
            );

            button.type = "button";

            button.disabled = item.stock < 1;

            button.setAttribute(
                "aria-pressed",
                "false"
            );

            button.setAttribute(
                "aria-label",
                "Talla " +
                item.size +
                (item.stock < 1 ? ", agotada" : "")
            );

            button.addEventListener("click", () => {

                selectSize(item);

            });

            sizeGroup.append(button);

        });

        setView(0);

        previousOverflow = document.body.style.overflow;

        document.body.style.overflow = "hidden";

        dialog.showModal();

        dialog.scrollTop = 0;

        $(".umbra-close").focus({
            preventScroll: true
        });

    }

    /* ========================================
       CERRAR PRODUCTO
    ======================================== */

    $(".umbra-close").addEventListener("click", () => {

        dialog.close();

    });

    dialog.addEventListener("click", (event) => {

        if (event.target !== dialog) return;

        const rect = dialog.getBoundingClientRect();

        if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
        ) {

            dialog.close();

        }

    });

    dialog.addEventListener("close", () => {

        document.body.style.overflow =
            previousOverflow;

        mainView.querySelector(".umbra-photo")?.remove();

        thumbs.replaceChildren();

        releaseGalleryUrls();

        opener?.focus({
            preventScroll: true
        });

    });

    /* ========================================
       NAVEGACIÓN DE FOTOGRAFÍAS
    ======================================== */

    $(".umbra-prev").addEventListener("click", () => {

        setView(currentView - 1);

    });

    $(".umbra-next").addEventListener("click", () => {

        setView(currentView + 1);

    });

    dialog.addEventListener("keydown", (event) => {

        if (event.target.closest(".umbra-sizes")) return;

        if (event.key === "ArrowLeft") {

            event.preventDefault();

            setView(currentView - 1);

        }

        if (event.key === "ArrowRight") {

            event.preventDefault();

            setView(currentView + 1);

        }

    });

    /* ========================================
       CARRITO PROVISIONAL
    ======================================== */

    addButton.addEventListener("click", () => {

        if (!selectedSize) return;

        feedback.textContent =
            "Talla " +
            selectedSize.size +
            " seleccionada. El carrito todavía no está habilitado.";

    });

    /* ========================================
       GENERAR TARJETAS DEL CATÁLOGO
    ======================================== */

    function renderProducts(products) {

        if (dialog.open) {

            dialog.close();

        }

        releaseCardUrls();

        grid.replaceChildren();

        if (products.length === 0) {

            grid.append(

                createElement(
                    "p",
                    "umbra-catalog-empty",
                    "PRÓXIMAMENTE."
                )

            );

            return;

        }

        for (const product of products) {

            const article = createElement(
                "article",
                "product"
            );

            const card = createElement(
                "button",
                "umbra-product-card"
            );

            card.type = "button";

            card.setAttribute(
                "aria-label",
                "Ver " + product.name
            );

            card.setAttribute(
                "aria-haspopup",
                "dialog"
            );

            /* Fotografía principal */

            const image = createElement(
                "div",
                "product-image"
            );

            image.append(

                createPhoto(
                    getViews(product)[0],
                    product.name
                )

            );

            /* Información de la tarjeta */

            const information = createElement(
                "div",
                "product-information"
            );

            const text = createElement("div");

            text.append(

                createElement(
                    "h3",
                    "",
                    product.name
                )

            );

            if (product.color) {

                text.append(

                    createElement(
                        "p",
                        "",
                        product.color
                    )

                );

            }

            if (product.price !== null) {

                text.append(

                    createElement(
                        "p",
                        "umbra-card-price",
                        money.format(product.price)
                    )

                );

            }

            const hasStock = product.sizes.some(
                (item) => item.stock > 0
            );

            if (!hasStock) {

                text.append(

                    createElement(
                        "p",
                        "umbra-card-status",
                        "AGOTADO"
                    )

                );

            }

            const arrow = createElement(
                "span",
                "product-arrow",
                "↗"
            );

            arrow.setAttribute("aria-hidden", "true");

            information.append(text, arrow);

            card.append(image, information);

            card.addEventListener("click", () => {

                openProduct(product, card);

            });

            article.append(card);

            grid.append(article);

        }

    }

    /* ========================================
       CONSULTAR PRODUCTOS PUBLICADOS
    ======================================== */

    async function refreshProducts() {

        const sequence = ++loadSequence;

        try {

            const allProducts = await db.list();

            const publishedProducts = allProducts.filter(

                (product) => {

                    return (
                        product.published &&
                        !db.validate(product, true)
                    );

                }

            );

            if (sequence !== loadSequence) return;

            const signature = JSON.stringify(

                publishedProducts.map((product) => [

                    product.id,
                    product.updatedAt

                ])

            );

            if (signature === lastSignature) return;

            lastSignature = signature;

            renderProducts(publishedProducts);

        } catch (error) {

            if (sequence !== loadSequence) return;

            lastSignature = null;

            releaseCardUrls();

            grid.replaceChildren(

                createElement(
                    "p",
                    "umbra-catalog-empty",
                    "No se pudo cargar la colección."
                )

            );

            console.error(error);

        }

    }

    /* ========================================
       SINCRONIZACIÓN CON ADMINISTRACIÓN
    ======================================== */

    db.subscribe(refreshProducts);

    window.addEventListener(
        "focus",
        refreshProducts
    );

    /* ========================================
       INICIALIZACIÓN
    ======================================== */

    refreshProducts();

})();
