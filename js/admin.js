
/* ========================================
   UMBRA — ADMINISTRATION
   Developed by Velora Studio
======================================== */

(() => {

    "use strict";

    const db = window.UmbraCatalog;

    const $ = (id) => document.getElementById(id);

    const form = $("productForm");
    const photosRoot = $("photoFields");
    const sizesRoot = $("sizeFields");
    const listRoot = $("productList");

    const photoFields = new Map();
    const sizeFields = new Map();
    const previewUrls = new Map();

    let listUrls = [];
    let products = [];
    let editing = null;
    let photos = {};
    let busy = false;
    let dirty = false;
    let pendingImages = 0;
    let formVersion = 0;
    let listVersion = 0;

    const money = new Intl.NumberFormat("es-MX", {
        style: "currency",
        currency: "MXN"
    });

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

    function showMessage(target, text, kind = "") {

        target.textContent = text;
        target.dataset.kind = kind;

    }

    function refreshButtons() {

        $("draftButton").disabled = busy || pendingImages > 0;

        $("publishButton").disabled = busy || pendingImages > 0;

        $("newProduct").disabled = busy;

        listRoot.querySelectorAll("button").forEach((button) => {

            button.disabled = busy;

        });

    }

    function setBusy(value) {

        busy = value;

        refreshButtons();

    }

    /* ========================================
       CALCULAR STOCK TOTAL
    ======================================== */

    function updateStockTotal() {

        let total = 0;

        sizeFields.forEach(({ check, stock }) => {

            if (check.checked) {

                total += Math.max(
                    0,
                    Number(stock.value) || 0
                );

            }

        });

        $("formStockTotal").textContent = total;

    }

    /* ========================================
       VISTA PREVIA DE FOTOGRAFÍAS
    ======================================== */

    function previewPhoto(key) {

        const field = photoFields.get(key);

        const previousUrl = previewUrls.get(key);

        if (previousUrl) {

            URL.revokeObjectURL(previousUrl);

        }

        previewUrls.delete(key);

        field.preview.replaceChildren();

        const file = photos[key];

        field.remove.hidden = !file;

        if (!file) {

            field.preview.textContent = "Sin fotografía";

            return;

        }

        const url = URL.createObjectURL(file);

        previewUrls.set(key, url);

        const image = createElement("img");

        image.src = url;

        image.alt = "Vista " + field.label.toLowerCase();

        field.preview.append(image);

    }

    /* ========================================
       COMPROBAR QUE LA IMAGEN SEA VÁLIDA
    ======================================== */

    function testImage(file) {

        const url = URL.createObjectURL(file);

        return new Promise((resolve, reject) => {

            const image = new Image();

            image.onload = () => {

                URL.revokeObjectURL(url);

                resolve();

            };

            image.onerror = () => {

                URL.revokeObjectURL(url);

                reject(
                    new Error("No se pudo abrir la fotografía.")
                );

            };

            image.src = url;

        });

    }

    /* ========================================
       GENERAR CAMPOS DE FOTOGRAFÍAS
    ======================================== */

    for (const photo of db.PHOTOS) {

        const { key, label, required } = photo;

        const wrapper = createElement(
            "div",
            "photo-field"
        );

        const photoLabel = createElement(
            "label",
            "",
            label + (required ? " *" : " (opcional)")
        );

        photoLabel.htmlFor = "photo-" + key;

        const preview = createElement(
            "div",
            "photo-preview",
            "Sin fotografía"
        );

        const input = createElement("input");

        input.type = "file";

        input.id = "photo-" + key;

        input.accept =
            "image/jpeg,image/png,image/webp,image/avif";

        const remove = createElement(
            "button",
            "remove-photo",
            "Quitar fotografía"
        );

        remove.type = "button";

        remove.hidden = true;

        const field = {
            label,
            preview,
            input,
            remove,
            token: 0
        };

        photoFields.set(key, field);

        input.addEventListener("change", async () => {

            const file = input.files[0];

            if (!file) return;

            const token = ++field.token;

            const version = formVersion;

            if (!db.validImage(file)) {

                showMessage(
                    $("formMessage"),
                    "Selecciona una imagen JPG, PNG, WebP o AVIF de máximo 15 MB.",
                    "error"
                );

                input.value = "";

                return;

            }

            pendingImages++;

            refreshButtons();

            try {

                await testImage(file);

                if (
                    version !== formVersion ||
                    token !== field.token
                ) {
                    return;
                }

                photos[key] = file;

                dirty = true;

                previewPhoto(key);

                showMessage($("formMessage"), "");

            } catch (error) {

                if (
                    version === formVersion &&
                    token === field.token
                ) {

                    input.value = "";

                    showMessage(
                        $("formMessage"),
                        error.message,
                        "error"
                    );

                }

            } finally {

                pendingImages--;

                refreshButtons();

            }

        });

        remove.addEventListener("click", () => {

            field.token++;

            delete photos[key];

            input.value = "";

            dirty = true;

            previewPhoto(key);

        });

        wrapper.append(
            photoLabel,
            preview,
            input,
            remove
        );

        photosRoot.append(wrapper);

    }

    /* ========================================
       GENERAR TALLAS Y STOCK
    ======================================== */

    for (const size of db.SIZES) {

        const row = createElement(
            "div",
            "size-row"
        );

        const label = createElement("label");

        const check = createElement("input");

        check.type = "checkbox";

        check.id = "size-" + size;

        label.append(
            check,
            document.createTextNode(size)
        );

        const stock = createElement("input");

        stock.type = "number";

        stock.min = "0";

        stock.step = "1";

        stock.value = "0";

        stock.disabled = true;

        stock.setAttribute(
            "aria-label",
            "Stock talla " + size
        );

        check.addEventListener("change", () => {

            stock.disabled = !check.checked;

            stock.required = check.checked;

            dirty = true;

            updateStockTotal();

        });

        stock.addEventListener("input", () => {

            dirty = true;

            updateStockTotal();

        });

        sizeFields.set(size, {
            check,
            stock
        });

        row.append(label, stock);

        sizesRoot.append(row);

    }

    form.addEventListener("input", () => {

        dirty = true;

    });

    /* ========================================
       LIMPIAR O CARGAR FORMULARIO
    ======================================== */

    function resetForm(product = null) {

        formVersion++;

        form.reset();

        editing = product;

        photos = {
            ...(product?.photos || {})
        };

        $("formTitle").textContent = product
            ? "Editar producto"
            : "Nuevo producto";

        $("name").value = product?.name || "";

        $("color").value = product?.color || "";

        $("price").value = product?.price ?? "";

        $("description").value =
            product?.description || "";

        photoFields.forEach(({ input }, key) => {

            input.value = "";

            previewPhoto(key);

        });

        sizeFields.forEach(({ check, stock }, size) => {

            const item = product?.sizes.find(
                (item) => item.size === size
            );

            check.checked = Boolean(item);

            stock.disabled = !item;

            stock.required = Boolean(item);

            stock.value = item?.stock ?? 0;

        });

        $("draftButton").textContent =
            product?.published
                ? "Guardar como borrador"
                : "Guardar borrador";

        $("publishButton").textContent =
            product?.published
                ? "Actualizar publicado"
                : "Publicar producto";

        updateStockTotal();

        showMessage($("formMessage"), "");

        dirty = false;

    }

    function confirmDiscard() {

        return !dirty || confirm(
            "Hay cambios sin guardar. ¿Deseas descartarlos?"
        );

    }

    /* ========================================
       NUEVO PRODUCTO
    ======================================== */

    $("newProduct").addEventListener("click", () => {

        if (busy || !confirmDiscard()) return;

        resetForm();

        $("editor").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        $("name").focus({
            preventScroll: true
        });

    });

    /* ========================================
       GUARDAR Y PUBLICAR PRODUCTOS
    ======================================== */

    form.addEventListener("submit", async (event) => {

        event.preventDefault();

        if (busy || pendingImages > 0) return;

        const published =
            event.submitter?.value === "publish";

        if (
            editing?.published &&
            !published &&
            !confirm(
                "¿Guardar como borrador? El producto dejará de aparecer en la tienda."
            )
        ) {

            return;

        }

        const sizes = [...sizeFields]

            .filter(([, field]) => field.check.checked)

            .map(([size, field]) => ({

                size,

                stock: field.stock.value === ""
                    ? NaN
                    : Number(field.stock.value)

            }));

        const product = {

            id: editing?.id,

            createdAt: editing?.createdAt,

            name: $("name").value.trim(),

            color: $("color").value.trim(),

            price: $("price").value === ""
                ? null
                : Number($("price").value),

            description: $("description").value.trim(),

            photos: {
                ...photos
            },

            sizes,

            published

        };

        const error = db.validate(product);

        if (error) {

            showMessage(
                $("formMessage"),
                error,
                "error"
            );

            return;

        }

        setBusy(true);

        try {

            await db.save(product);

            resetForm();

            showMessage(
                $("formMessage"),
                published
                    ? "Producto publicado correctamente."
                    : "Borrador guardado correctamente.",
                "success"
            );

        } catch (error) {

            showMessage(
                $("formMessage"),
                error.message || "No se pudo guardar el producto.",
                "error"
            );

        } finally {

            setBusy(false);

        }

    });

    /* ========================================
       CREAR BOTONES DEL CATÁLOGO
    ======================================== */

    function createButton(text, className, handler) {

        const button = createElement(
            "button",
            className,
            text
        );

        button.type = "button";

        button.disabled = busy;

        button.addEventListener("click", handler);

        return button;

    }

    /* ========================================
       PUBLICAR O DESPUBLICAR
    ======================================== */

    async function togglePublished(id) {

        if (busy) return;

        if (editing?.id === id && dirty) {

            showMessage(
                $("listMessage"),
                "Guarda o descarta los cambios antes de modificar la publicación.",
                "error"
            );

            return;

        }

        setBusy(true);

        try {

            const product = await db.get(id);

            if (!product) {

                throw new Error("El producto ya no existe.");

            }

            const nextProduct = {

                ...product,

                published: !product.published

            };

            const error = db.validate(nextProduct);

            if (error) {

                throw new Error(error);

            }

            await db.save(nextProduct);

            if (editing?.id === id) {

                resetForm(nextProduct);

            }

            showMessage(
                $("listMessage"),
                nextProduct.published
                    ? "Producto publicado."
                    : "Producto retirado de la tienda.",
                "success"
            );

        } catch (error) {

            showMessage(
                $("listMessage"),
                error.message,
                "error"
            );

        } finally {

            setBusy(false);

        }

    }

    /* ========================================
       ELIMINAR PRODUCTO
    ======================================== */

    async function deleteProduct(id, name) {

        if (busy) return;

        const confirmed = confirm(
            '¿Eliminar permanentemente "' + name + '" y sus fotografías?'
        );

        if (!confirmed) return;

        setBusy(true);

        try {

            await db.remove(id);

            if (editing?.id === id) {

                resetForm();

            }

            showMessage(
                $("listMessage"),
                "Producto eliminado correctamente.",
                "success"
            );

        } catch (error) {

            showMessage(
                $("listMessage"),
                error.message,
                "error"
            );

        } finally {

            setBusy(false);

        }

    }

    /* ========================================
       MOSTRAR PRODUCTOS EN EL PANEL
    ======================================== */

    function renderProducts() {

        listUrls.forEach((url) => {

            URL.revokeObjectURL(url);

        });

        listUrls = [];

        listRoot.replaceChildren();

        const filter = $("filter").value;

        const filteredProducts = products.filter((product) => {

            return (
                filter === "all" ||
                product.published === (filter === "published")
            );

        });

        $("count").textContent =
            products.length +
            (products.length === 1 ? " producto" : " productos");

        if (filteredProducts.length === 0) {

            listRoot.append(

                createElement(
                    "p",
                    "empty",
                    products.length
                        ? "No hay productos con este filtro."
                        : "Aún no has registrado ningún producto."
                )

            );

            return;

        }

        for (const product of filteredProducts) {

            const row = createElement(
                "article",
                "product-row"
            );

            /* Fotografía principal */

            if (product.photos?.front) {

                const image = createElement("img");

                const url = URL.createObjectURL(
                    product.photos.front
                );

                listUrls.push(url);

                image.src = url;

                image.alt = product.name;

                row.append(image);

            } else {

                row.append(

                    createElement(
                        "div",
                        "no-photo",
                        "Sin foto"
                    )

                );

            }

            /* Información */

            const information = createElement("div");

            const name = createElement(
                "h3",
                "",
                product.name
            );

            const status = createElement(
                "span",

                product.published
                    ? "status published"
                    : "status",

                product.published
                    ? "Publicado"
                    : "Borrador"
            );

            const sizesText = product.sizes

                .map((item) => {

                    return item.size + ": " + item.stock;

                })

                .join(" · ");

            const sizes = createElement(
                "p",
                "",
                sizesText || "Sin tallas"
            );

            const totalStock = product.sizes.reduce(
                (total, item) => total + item.stock,
                0
            );

            const stock = createElement(
                "p",
                "",
                "Stock total: " + totalStock +
                (
                    product.price !== null
                        ? " · " + money.format(product.price)
                        : ""
                )
            );

            /* Acciones */

            const actions = createElement(
                "div",
                "row-actions"
            );

            const editButton = createButton(
                "Editar",
                "secondary",
                async () => {

                    if (busy || !confirmDiscard()) return;

                    try {

                        const current = await db.get(product.id);

                        if (!current) {

                            throw new Error(
                                "El producto ya no existe."
                            );

                        }

                        resetForm(current);

                        $("editor").scrollIntoView({
                            behavior: "smooth",
                            block: "start"
                        });

                        $("name").focus({
                            preventScroll: true
                        });

                    } catch (error) {

                        showMessage(
                            $("listMessage"),
                            error.message,
                            "error"
                        );

                    }

                }
            );

            const publishButton = createButton(

                product.published
                    ? "Despublicar"
                    : "Publicar",

                "secondary",

                () => togglePublished(product.id)

            );

            const deleteButton = createButton(

                "Eliminar",

                "danger",

                () => deleteProduct(
                    product.id,
                    product.name
                )

            );

            actions.append(
                editButton,
                publishButton,
                deleteButton
            );

            information.append(
                name,
                status,
                sizes,
                stock,
                actions
            );

            row.append(information);

            listRoot.append(row);

        }

    }

    /* ========================================
       CARGAR CATÁLOGO
    ======================================== */

    async function refreshProducts() {

        const token = ++listVersion;

        try {

            const currentProducts = await db.list();

            if (token !== listVersion) return;

            products = currentProducts;

            renderProducts();

        } catch (error) {

            if (token !== listVersion) return;

            showMessage(
                $("listMessage"),
                "No se pudo cargar el catálogo. " + error.message,
                "error"
            );

        }

    }

    /* ========================================
       FILTROS
    ======================================== */

    $("filter").addEventListener(
        "change",
        renderProducts
    );

    /* ========================================
       SINCRONIZACIÓN
    ======================================== */

    db.subscribe(refreshProducts);

    window.addEventListener(
        "focus",
        refreshProducts
    );

    /* ========================================
       INICIALIZACIÓN
    ======================================== */

    resetForm();

    refreshProducts();

})();
