namespace ARMCustomAPI.Models
{
    public class ViObjectDef
    {
        public string objectName { get; set; }
        public bool allowUpdate { get; set; }
        public string classDefName { get; set; }
        public string columnSetName { get; set; }
        public string namePropertyDef { get; set; }
        public List<Dictionary<string, string>> columnItems { get; set; } = new List<Dictionary<string, string>>();
        public List<RelDefCreation> relDefCreationList { get; set; } = new List<RelDefCreation> { };
        public List<NestedProperty> nestedPropertyList { get; set; } = new List<NestedProperty> { };
        public List<VIReportSettings> viReportSettings { get; set; } = new List<VIReportSettings> { };
    }

    public class RelDefCreation
    {
        public string relDef { get; set; }
        public string viObjectClassDefName { get; set; }
        public string tagPropertyUID { get; set; }
        public string viObjectPropertyNameForTagValue { get; set; }
    }

    public class NestedProperty
    {
        public string viObjectPropertyNameForTagValue { get; set; }
        public string viObjectPropertyNameForTagValueNew { get; set; }
        public string excelValue { get; set; }
        public string tagPropertyUID { get; set; }
    }

    public class CreateRelUIDList
    {
        public string reldef { get; set; }
        public string viObjectOBID { get; set; }
        public List<string> tagOBIDList { get; set; } = new List<string>();
    };

    public class VIReportSettings
    {
        public string propertyName { get; set; }
        public string tagPropertyName { get; set; }
    }
}
