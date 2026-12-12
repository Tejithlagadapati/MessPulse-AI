function getPageParams(query = {}) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    return { page, limit, skip: (page - 1) * limit };
}

function getPagination(page, limit, totalItems) {
    return { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) };
}

module.exports = { getPageParams, getPagination };
