
/* ========================================
   UMBRA — LOCAL DATABASE
   Developed by Velora Studio
======================================== */

(() => {

    "use strict";

    const DB_NAME = "umbra-catalog-v1";
    const STORE = "products";

    /* ========================================
       CONFIGURACIÓN DEL CATÁLOGO
    ======================================== */

    const PHOTOS = [
        { key: "front", label: "Frontal", required: true },
        { key: "side", label: "Lateral", required: true },
        { key: "back", label: "Espalda", required: true },
        { key: "model", label: "Modelo", required: false }
    ];

    const SIZES = [
        "XS",
        "S",
        "M",
        "L",
        "XL",
        "XXL"
    ];

    const ALLOWED_TYPES = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/avif"
    ];

    const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

    let dbPromise;

    const listeners = new Set();

    /* ========================================
       SINCRONIZACIÓN ENTRE PESTAÑAS
    ======================================== */

    let channel;

    try {

        channel = new BroadcastChannel(
            "umbra-catalog-updates"
        );

    } catch {

        channel = null;

    }

    function signalListeners() {

        for (const callback of listeners) {

            callback();

        }

    }

    if (channel) {

        channel.onmessage = signalListeners;

    }

    window.addEventListener("storage", (event) => {

        if (event.key === "umbra-catalog-update") {

            signalListeners();

        }

    });

    function notify() {

        if (channel) {

            channel.postMessage("changed");

        } else {

            try {

                localStorage.setItem(
                    "umbra-catalog-update",
                    String(Date.now())
                );

            } catch {}

        }

        signalListeners();

    }

    /* ========================================
       CONEXIÓN CON INDEXEDDB
    ======================================== */

    function open() {

        if (dbPromise) {

            return dbPromise;

        }

        dbPromise = new Promise((resolve, reject) => {

            if (!window.indexedDB) {

                reject(
                    new Error(
                        "Este navegador no permite utilizar IndexedDB."
                    )
                );

                return;

            }

            const request = indexedDB.open(DB_NAME, 1);

            request.onupgradeneeded = () => {

                const database = request.result;

                if (!database.objectStoreNames.contains(STORE)) {

                    database.createObjectStore(STORE, {
                        keyPath: "id"
                    });

                }

            };

            request.onsuccess = () => {

                const database = request.result;

                database.onversionchange = () => {

                    database.close();

                    dbPromise = null;

                };

                resolve(database);

            };

            request.onerror = () => {

                reject(
                    request.error ||
                    new Error("No se pudo abrir el catálogo.")
                );

            };

            request.onblocked = () => {

                reject(
                    new Error(
                        "Cierra las otras pestañas de UMBRA e inténtalo nuevamente."
                    )
                );

            };

        }).catch((error) => {

            dbPromise = null;

            throw error;

        });

        return dbPromise;

    }

    /* ========================================
       TRANSACCIONES
    ======================================== */

    async function transact(mode, perform) {

        const database = await open();

        return new Promise((resolve, reject) => {

            const transaction = database.transaction(
                STORE,
                mode
            );

            const objectStore =
                transaction.objectStore(STORE);

            let request;

            transaction.oncomplete = () => {

                resolve(request?.result);

            };

            transaction.onerror = () => {

                reject(
                    transaction.error ||
                    request?.error ||
                    new Error("Error en la base de datos.")
                );

            };

            transaction.onabort = () => {

                reject(
                    transaction.error ||
                    request?.error ||
                    new Error("La operación fue cancelada.")
                );

            };

            try {

                request = perform(objectStore);

            } catch (error) {

                try {

                    transaction.abort();

                } catch {}

                reject(error);

            }

        });

    }

    /* ========================================
       CONSULTAR PRODUCTOS
    ======================================== */

    async function list() {

        const products = await transact(
            "readonly",
            (store) => store.getAll()
        );

        return products.sort((a, b) => {

            return (
                b.createdAt - a.createdAt ||
                a.name.localeCompare(b.name)
            );

        });

    }

    function get(id) {

        return transact(
            "readonly",
            (store) => store.get(id)
        );

    }

    /* ========================================
       VALIDAR FOTOGRAFÍAS
    ======================================== */

    function validImage(file) {

        return (
            file instanceof Blob &&
            ALLOWED_TYPES.includes(file.type) &&
            file.size > 0 &&
            file.size <= MAX_IMAGE_BYTES
        );

    }

    /* ========================================
       VALIDAR PRODUCTOS
    ======================================== */

    function validate(
        product,
        publishing = product.published
    ) {

        if (!product.name || !product.name.trim()) {

            return "Escribe el nombre del producto.";

        }

        if (
            product.price !== null &&
            (
                !Number.isFinite(product.price) ||
                product.price < 0
            )
        ) {

            return "Introduce un precio válido o déjalo vacío.";

        }

        if (!Array.isArray(product.sizes)) {

            return "Selecciona las tallas del producto.";

        }

        const registeredSizes = new Set();

        for (const item of product.sizes) {

            if (
                !SIZES.includes(item.size) ||
                registeredSizes.has(item.size) ||
                !Number.isSafeInteger(item.stock) ||
                item.stock < 0
            ) {

                return "Revisa las tallas y las cantidades de stock.";

            }

            registeredSizes.add(item.size);

        }

        for (const photo of PHOTOS) {

            const file = product.photos?.[photo.key];

            if (file && !validImage(file)) {

                return (
                    "La fotografía " +
                    photo.label.toLowerCase() +
                    " debe ser JPG, PNG, WebP o AVIF y pesar máximo 15 MB."
                );

            }

            if (
                publishing &&
                photo.required &&
                !file
            ) {

                return (
                    "Agrega la fotografía " +
                    photo.label.toLowerCase() +
                    " antes de publicar."
                );

            }

        }

        if (publishing && product.sizes.length === 0) {

            return "Selecciona al menos una talla antes de publicar.";

        }

        return "";

    }

    /* ========================================
       GENERAR IDENTIFICADOR
    ======================================== */

    function generateId() {

        return (
            window.crypto?.randomUUID?.() ||
            Date.now().toString(36) +
            "-" +
            Math.random().toString(36).slice(2)
        );

    }

    /* ========================================
       GUARDAR O ACTUALIZAR PRODUCTO
    ======================================== */

    async function save(product) {

        const error = validate(product);

        if (error) {

            throw new Error(error);

        }

        const now = Date.now();

        const nextProduct = {

            ...product,

            id: product.id || generateId(),

            createdAt: product.createdAt || now,

            updatedAt: now

        };

        await transact(
            "readwrite",
            (store) => store.put(nextProduct)
        );

        notify();

        return nextProduct;

    }

    /* ========================================
       ELIMINAR PRODUCTO
    ======================================== */

    async function remove(productId) {

        await transact(
            "readwrite",
            (store) => store.delete(productId)
        );

        notify();

    }

    /* ========================================
       ESCUCHAR ACTUALIZACIONES
    ======================================== */

    function subscribe(callback) {

        listeners.add(callback);

        return () => {

            listeners.delete(callback);

        };

    }

    /* ========================================
       API LOCAL DE UMBRA
    ======================================== */

    window.UmbraCatalog = {

        list,

        get,

        save,

        remove,

        subscribe,

        validate,

        validImage,

        PHOTOS,

        SIZES,

        MAX_IMAGE_BYTES

    };

})();

/* ========================================
   UMBRA — PUBLICACIÓN DEL CATÁLOGO
======================================== */

(() => {

    const catalog = window.UmbraCatalog;
    const localList = catalog.list.bind(catalog);

    // Convertir fotografías para exportarlas
    function imageToBase64(blob) {

        return new Promise((resolve, reject) => {

            const reader = new FileReader();

            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;

            reader.readAsDataURL(blob);

        });

    }

    // Exportar productos publicados
    catalog.exportPublished = async function () {

        const products = (await localList()).filter(
            product => product.published
        );

        const result = await Promise.all(

            products.map(async product => {

                const photos = {};

                for (const [key, file] of Object.entries(
                    product.photos || {}
                )) {

                    if (file instanceof Blob) {
                        photos[key] = await imageToBase64(file);
                    }

                }

                return {
                    ...product,
                    photos
                };

            })

        );

        const file = new Blob(
            [JSON.stringify(result, null, 2)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(file);

        const link = document.createElement("a");

        link.href = url;
        link.download = "products.json";

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);

    };

    // Cargar catálogo público desde GitHub
    async function loadPublicCatalog() {

        const response = await fetch("./products.json", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("No se pudo cargar el catálogo público.");
        }

        const products = await response.json();

        return Promise.all(

            products.map(async product => {

                const photos = {};

                for (const [key, value] of Object.entries(
                    product.photos || {}
                )) {

                    if (value) {

                        const response = await fetch(value);

                        photos[key] = await response.blob();

                    }

                }

                return {
                    ...product,
                    photos
                };

            })

        );

    }

    // Utilizar el catálogo público en GitHub Pages
    if (window.location.hostname.endsWith(".github.io")) {

        catalog.list = loadPublicCatalog;

        catalog.get = async function (id) {

            const products = await loadPublicCatalog();

            return products.find(
                product => product.id === id
            );

        };

    }

})();
