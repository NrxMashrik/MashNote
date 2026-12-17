//! Document-level configuration for the MashNote Ink Engine.
//!
//! InkConfig defines the logical dimensions of an ink document.
//! Configuration is validated at construction and remains immutable.

use crate::error::InkError;

/// Defines the logical dimensions of an ink document.
///
/// Both dimensions must be finite and strictly positive.
///
/// Document coordinates use logical units rather than screen pixels.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct InkConfig {
    width: f64,
    height: f64,
}

impl InkConfig {
    /// Creates a new validated document configuration.
    ///
    /// # Errors
    ///
    /// Returns `InkError::InvalidDocumentDimensions` if either
    /// dimension is non-finite or less than or equal to zero.
    pub fn new(width: f64, height: f64) -> Result<Self, InkError> {
        if !width.is_finite() || !height.is_finite() || width <= 0.0 || height <= 0.0 {
            return Err(InkError::InvalidDocumentDimensions);
        }

        Ok(Self { width, height })
    }

    /// Returns the document width in logical units.
    pub const fn width(&self) -> f64 {
        self.width
    }

    /// Returns the document height in logical units.
    pub const fn height(&self) -> f64 {
        self.height
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn creates_valid_configuration() {
        let config =
            InkConfig::new(1920.0, 1080.0).expect("Valid document dimensions should be accepted");

        assert_eq!(config.width(), 1920.0);
        assert_eq!(config.height(), 1080.0);
    }

    #[test]
    fn accepts_small_positive_dimensions() {
        assert!(InkConfig::new(0.001, 0.001).is_ok());
    }

    #[test]
    fn rejects_zero_width() {
        assert_eq!(
            InkConfig::new(0.0, 1080.0),
            Err(InkError::InvalidDocumentDimensions)
        );
    }

    #[test]
    fn rejects_negative_width() {
        assert_eq!(
            InkConfig::new(-100.0, 1080.0),
            Err(InkError::InvalidDocumentDimensions)
        );
    }

    #[test]
    fn rejects_zero_height() {
        assert_eq!(
            InkConfig::new(1920.0, 0.0),
            Err(InkError::InvalidDocumentDimensions)
        );
    }

    #[test]
    fn rejects_negative_height() {
        assert_eq!(
            InkConfig::new(1920.0, -100.0),
            Err(InkError::InvalidDocumentDimensions)
        );
    }

    #[test]
    fn rejects_non_finite_width() {
        for width in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY] {
            assert_eq!(
                InkConfig::new(width, 1080.0),
                Err(InkError::InvalidDocumentDimensions)
            );
        }
    }

    #[test]
    fn rejects_non_finite_height() {
        for height in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY] {
            assert_eq!(
                InkConfig::new(1920.0, height),
                Err(InkError::InvalidDocumentDimensions)
            );
        }
    }
}
