//! Document identity, configuration, and coordinate validation.

use crate::config::InkConfig;
use crate::error::InkError;
use crate::point::InkPoint;

/// A caller-provided, validated document identifier.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DocumentId(String);

impl DocumentId {
    /// Creates a document ID without silently normalizing its value.
    ///
    /// Empty, whitespace-only, and surrounding-whitespace values are rejected.
    pub fn new(value: impl Into<String>) -> Result<Self, InkError> {
        let value = value.into();

        if value.trim().is_empty() || value.trim() != value {
            return Err(InkError::InvalidDocumentId);
        }

        Ok(Self(value))
    }

    /// Returns the identifier as a string slice.
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// An immutable document with validated identity and dimensions.
#[derive(Debug, Clone, PartialEq)]
pub struct Document {
    id: DocumentId,
    config: InkConfig,
}

impl Document {
    /// Constructs a document from an already validated ID and configuration.
    pub fn new(id: DocumentId, config: InkConfig) -> Self {
        Self { id, config }
    }

    /// Returns the document identity.
    pub fn id(&self) -> &DocumentId {
        &self.id
    }

    /// Returns the document configuration.
    pub const fn config(&self) -> &InkConfig {
        &self.config
    }

    /// Returns the document width in logical units.
    pub const fn width(&self) -> f64 {
        self.config.width()
    }

    /// Returns the document height in logical units.
    pub const fn height(&self) -> f64 {
        self.config.height()
    }

    /// Validates a point against inclusive document boundaries.
    ///
    /// Intrinsic point validity is checked by `InkPoint::new`.
    pub fn validate_point(&self, point: &InkPoint) -> Result<(), InkError> {
        if point.x() < 0.0
            || point.x() > self.width()
            || point.y() < 0.0
            || point.y() > self.height()
        {
            return Err(InkError::PointOutsideDocumentBounds);
        }

        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_document() -> Document {
        let id = DocumentId::new("document-001").unwrap();
        let config = InkConfig::new(1920.0, 1080.0).unwrap();
        Document::new(id, config)
    }

    fn point(x: f64, y: f64) -> InkPoint {
        InkPoint::new(x, y, 0.5, 1000, None).unwrap()
    }

    #[test]
    fn accepts_valid_document_id() {
        assert_eq!(
            DocumentId::new("document-001").unwrap().as_str(),
            "document-001"
        );
    }

    #[test]
    fn rejects_empty_document_id() {
        assert_eq!(DocumentId::new(""), Err(InkError::InvalidDocumentId));
    }

    #[test]
    fn rejects_whitespace_only_document_id() {
        assert_eq!(DocumentId::new("   "), Err(InkError::InvalidDocumentId));
        assert_eq!(DocumentId::new("\t\n"), Err(InkError::InvalidDocumentId));
    }

    #[test]
    fn rejects_leading_whitespace() {
        assert_eq!(
            DocumentId::new(" document-001"),
            Err(InkError::InvalidDocumentId)
        );
    }

    #[test]
    fn rejects_trailing_whitespace() {
        assert_eq!(
            DocumentId::new("document-001 "),
            Err(InkError::InvalidDocumentId)
        );
    }

    #[test]
    fn accepts_long_document_id() {
        let id = "a".repeat(10_000);
        assert!(DocumentId::new(id).is_ok());
    }

    #[test]
    fn constructs_document_and_exposes_read_only_data() {
        let document = test_document();

        assert_eq!(document.id().as_str(), "document-001");
        assert_eq!(document.width(), 1920.0);
        assert_eq!(document.height(), 1080.0);
        assert_eq!(document.config().width(), 1920.0);
        assert_eq!(document.config().height(), 1080.0);
    }

    #[test]
    fn accepts_all_inclusive_boundaries() {
        let document = test_document();

        assert!(document.validate_point(&point(0.0, 0.0)).is_ok());
        assert!(document.validate_point(&point(1920.0, 0.0)).is_ok());
        assert!(document.validate_point(&point(0.0, 1080.0)).is_ok());
        assert!(document.validate_point(&point(1920.0, 1080.0)).is_ok());
    }

    #[test]
    fn accepts_points_inside_document() {
        let document = test_document();

        assert!(document.validate_point(&point(120.5, 250.75)).is_ok());
    }

    #[test]
    fn rejects_negative_coordinates() {
        let document = test_document();

        assert_eq!(
            document.validate_point(&point(-1.0, 100.0)),
            Err(InkError::PointOutsideDocumentBounds)
        );
        assert_eq!(
            document.validate_point(&point(100.0, -1.0)),
            Err(InkError::PointOutsideDocumentBounds)
        );
    }

    #[test]
    fn rejects_coordinates_beyond_document_dimensions() {
        let document = test_document();

        assert_eq!(
            document.validate_point(&point(1921.0, 100.0)),
            Err(InkError::PointOutsideDocumentBounds)
        );
        assert_eq!(
            document.validate_point(&point(100.0, 1081.0)),
            Err(InkError::PointOutsideDocumentBounds)
        );
    }
}
