// pgvector accepts a vector as a string literal like "[0.1,0.2,0.3]".
// We pass it as a parameter and cast with $n::vector in the SQL.
function toVectorLiteral(arr) {
  return `[${arr.join(',')}]`;
}

module.exports = { toVectorLiteral };
