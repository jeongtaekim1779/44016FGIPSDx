using ARMCustomAPI.Data;
using ARMCustomAPI.Data._5D;
using Microsoft.EntityFrameworkCore;

namespace ARMCustomAPI.Services._5D
{
    public class SteelStructure5DDataService
    {
        private const string DISCIPLINE_STEELSTRUCURE = "Steel Structure";
        private readonly ApplicationDbContext _dbContext;

        public SteelStructure5DDataService(ApplicationDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        #region Implemented Methods
        public async Task RefreshCompletenessDataAsync(string config)
        {
            using var transaction = await _dbContext.Database.BeginTransactionAsync();

            try
            {
                await DeleteAllSteelStructure5DDataAsync(config);
                await DeleteAllSteelStructure5DTagRelDataAsync(config);
                await DeleteAllSteelStructure5DChartDataAsync(config);
                await InsertSteelStructure5DDataAsync(config);
                await transaction.CommitAsync();
            }
            catch (Exception exception)
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        public async Task<List<FGIP_5D_STEELSTRUCTURE>> Get5DSteelStructureData(string config)
        {
            return await _dbContext.FGIP_5D_STEELSTRUCTURE.Where(x => x.CONFIG == config).OrderBy(x => x.ARM5DObjSteelStructureCategories).ToListAsync();
        }

        public async Task<List<FGIP_5D_STEELSTRUCTURE>> Get5DSteelStructureDataByConfigAndCategory(string config, string category)
        {
            return await _dbContext.FGIP_5D_STEELSTRUCTURE
                                   .Where(x => x.CONFIG == config && x.ARM5DObjSteelStructureCategories == category)
                                   .OrderBy(x => x.ARM5DObjSteelStructureCategories)
                                   .ToListAsync();
        }

        public async Task<List<FGIP_5D_CHART>> Get5DSteelStructureChartDataByConfigAndDiscipline(string config, string discipline)
        {
            return await _dbContext.FGIP_5D_CHART
                           .Where(x => x.CONFIG == config && x.DISCIPLINE == discipline)
                           .Select(x => new FGIP_5D_CHART
                           {
                               OBID = x.OBID,
                               CONFIG = x.CONFIG,
                               DISCIPLINE = x.DISCIPLINE,
                               CATEGORY = x.CATEGORY,
                               VALUE = float.Parse(x.VALUE.ToString()),
                               TEXT = x.TEXT
                           })
                           .OrderBy(x => x.CATEGORY)
                           .ToListAsync();
        }

        #endregion

        #region Private Methods
        public async Task DeleteAllSteelStructure5DDataAsync(string config)
        {
            await _dbContext.Database.ExecuteSqlRawAsync(string.Format("DELETE FROM FGIP_5D_STEELSTRUCTURE WHERE CONFIG = '{0}'", config));
        }

        public async Task DeleteAllSteelStructure5DTagRelDataAsync(string config)
        {
            await _dbContext.Database.ExecuteSqlRawAsync(string.Format("DELETE FROM FGIP_5D_TAG WHERE CONFIG = '{0}' AND ARM5DDISCIPLINE = '{1}'", config, DISCIPLINE_STEELSTRUCURE));
        }

        public async Task DeleteAllSteelStructure5DChartDataAsync(string config)
        {
            await _dbContext.Database.ExecuteSqlRawAsync(string.Format("DELETE FROM FGIP_5D_CHART WHERE CONFIG = '{0}' AND DISCIPLINE = '{1}'", config, DISCIPLINE_STEELSTRUCURE));
        }

        public async Task InsertSteelStructure5DDataAsync(string config)
        {
            // All 5D Steel Structure 리스트
            string strQueryAll5DSteelStructure = string.Format(
                @"
                SELECT 
                    SS5D.OBID AS [OBID],
                    SS5D.OBJUID AS [OBJUID],
                    SS5D.CONFIG AS [CONFIG],
	                MAX(CASE WHEN SS5DPR.PROPERTYDEFUID = 'ARM5DObjSteelStructureDiscipline' THEN SS5DPR.STRVALUE END) AS [ARM5DOBJSTEELSTRUCTUREDISCIPLINE],
                    MAX(CASE WHEN SS5DPR.PROPERTYDEFUID = 'ARM5DObjSteelStructureCategories' THEN SS5DPR.STRVALUE END) AS [ARM5DOBJSTEELSTRUCTURECATEGORIES],
	                MAX(CASE WHEN SS5DPR.PROPERTYDEFUID = 'ARM5DObjSteelStructureConsistencyTag' THEN SS5DPR.STRVALUE END) AS [ARM5DOBJSTEELSTRUCTURECONSISTENCYTAG],
	                MAX(CASE WHEN SS5DPR.PROPERTYDEFUID = 'ARM5DObjSteelStructureDryWeight_kg' THEN SS5DPR.STRVALUE END) AS [ARM5DOBJSTEELSTRUCTUREDRYWEIGHT_KG],
	                MAX(CASE WHEN SS5DPR.PROPERTYDEFUID = 'ARM5DObjSteelStructureDryWeight_ton' THEN SS5DPR.STRVALUE END) AS [ARM5DOBJSTEELSTRUCTUREDRYWEIGHT_TON],
	                MAX(CASE WHEN SS5DPR.PROPERTYDEFUID = 'ARM5DObjSteelStructureFabUnitCost' THEN SS5DPR.STRVALUE END) AS [ARM5DOBJSTEELSTRUCTUREFABUNITCOST],
	                MAX(CASE WHEN SS5DPR.PROPERTYDEFUID = 'ARM5DObjSteelStructureConstructionUnitCost' THEN SS5DPR.STRVALUE END) AS [ARM5DOBJSTEELSTRUCTURECONSTRUCTIONUNITCOST],
	                MAX(CASE WHEN SS5DPR.PROPERTYDEFUID = 'ARM5DObjSteelStructureFabCost' THEN SS5DPR.STRVALUE END) AS [ARM5DOBJSTEELSTRUCTUREFABCOST],
	                MAX(CASE WHEN SS5DPR.PROPERTYDEFUID = 'ARM5DObjSteelStructureInstallationCost' THEN SS5DPR.STRVALUE END) AS [ARM5DOBJSTEELSTRUCTUREINSTALLATIONCOST],
	                MAX(CASE WHEN SS5DPR.PROPERTYDEFUID = 'ARM5DObjSteelStructureTotalCost' THEN SS5DPR.STRVALUE END) AS [ARM5DOBJSTEELSTRUCTURETOTALCOST],
                    MAX(CASE WHEN SS5DPR.PROPERTYDEFUID = 'ARM5DObjSteelStructureRatio' THEN SS5DPR.STRVALUE END) AS [ARM5DOBJSTEELSTRUCTURERATIO]
                FROM 
                    DATAOBJ AS SS5D
                INNER JOIN 
                    DATAOBJPR AS SS5DPR ON SS5DPR.OBJOBID = SS5D.OBID
                    AND SS5DPR.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                WHERE 
	                SS5D.CONFIG = '{0}'
                    AND SS5D.OBJDEFUID = 'ARM5DObjectSteelStructure'
                    AND SS5D.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                GROUP BY SS5D.OBID, SS5D.OBJUID, SS5D.CONFIG
                ", config
            );

            var all5DSteelStructureList = await _dbContext
                .FGIP_5D_STEELSTRUCTURE
                .FromSqlRaw(strQueryAll5DSteelStructure).AsNoTracking().ToListAsync();

            if (all5DSteelStructureList.Any())
            {
                // FGIP_5D_STEELSTRUCTURE
                _dbContext.FGIP_5D_STEELSTRUCTURE.AddRange(all5DSteelStructureList);
                _dbContext.SaveChanges();

                //ChartData
                //1. Get Total Cost
                var totalCostSum = all5DSteelStructureList.Sum(steelStructureData => _5DUtil.ConvertStringToNumber(steelStructureData.ARM5DObjSteelStructureTotalCost));

                //2. Get Distinct Categories
                var distinctCategories = all5DSteelStructureList
                                        .Select(steelStructureData => steelStructureData.ARM5DObjSteelStructureCategories)
                                        .Distinct()
                                        .ToList();

                var chartDataList = new List<FGIP_5D_CHART>();
                foreach (var categories in distinctCategories)
                {
                    var totalCostSumForCategory = all5DSteelStructureList
                                                    .Where(steelStructureData => steelStructureData.ARM5DObjSteelStructureCategories == categories)
                                                    .Sum(steelStructureData => _5DUtil.ConvertStringToNumber(steelStructureData.ARM5DObjSteelStructureTotalCost));
                    var percentage = totalCostSumForCategory / totalCostSum;

                    FGIP_5D_CHART chartItem = new FGIP_5D_CHART
                    {
                        OBID = Guid.NewGuid().ToString(),
                        CONFIG = config,
                        DISCIPLINE = DISCIPLINE_STEELSTRUCURE,
                        CATEGORY = categories,
                        VALUE = (float)percentage,
                        TEXT = totalCostSumForCategory.ToString()
                    };
                    chartDataList.Add(chartItem);
                }

                // FGIP_5D_CHART
                _dbContext.FGIP_5D_CHART.AddRange(chartDataList);
                _dbContext.SaveChanges();
            }

            // 5D Steel Structure - Tag rel 리스트
            string strQueryAll5DSteelStructureTagRel = string.Format(
                @"
                   SELECT 
                        ALLTAG.OBID,
                        ALLTAG.OBJUID,
                        ALLTAG.CONFIG,
                        ALLTAG.NAME,
	                    ALLTAG.DESCRIPTION,
	                    ALLTAG.SDAITEMCLASSIFICATION,
	                    ALLTAG.ARMTAGDISCIPLINE,
	                    ALLTAG.ARMSENADISCIPLINE,
	                    ALLTAG.CREATIONDATE,
	                    ALLTAG.LASTUPDATEDATE,
                        STEEL.ARM5DOBJSTEELSTRUCTUREDISCIPLINE AS ARM5DDISCIPLINE,
                        STEEL.ARM5DOBJSTEELSTRUCTURECATEGORIES AS ARM5DCATEGORIES
                    FROM 
                        (SELECT TAGOBJ.OBID AS OBID
			                    , TAGOBJ.OBJUID AS OBJUID    
			                    , TAGOBJ.CONFIG AS CONFIG
			                    , MAX(TAGOBJ.OBJNAME) AS NAME
			                    , MAX(TAGOBJ.DESCRIPTION) AS DESCRIPTION
			                    , MAX(CASE WHEN TAGPROPERTY.PROPERTYDEFUID = 'ARMTagClassName' THEN CASE WHEN PROPERTYENUM.OBJNAME IS NOT NULL THEN PROPERTYENUM.OBJNAME ELSE TAGPROPERTY.STRVALUE END END) AS [SDAITEMCLASSIFICATION]
			                    , MAX(TAGDISCIPLINEOBJ.OBJNAME) AS [ARMTAGDISCIPLINE]
			                    , MAX(CASE WHEN TAGPROPERTY.PROPERTYDEFUID = 'ARMSENADiscipline' THEN CASE WHEN PROPERTYENUM.OBJNAME IS NOT NULL THEN PROPERTYENUM.OBJNAME ELSE TAGPROPERTY.STRVALUE END END) AS [ARMSENADISCIPLINE]
			                    , MAX(TAGOBJ.CREATIONDATE) AS CREATIONDATE
			                    , MAX(TAGOBJ.LASTUPDATED) AS LASTUPDATEDATE
   			                    FROM DATAOBJ AS TAGOBJ      		
					                    LEFT OUTER JOIN DATAOBJPR AS TAGDISCIPLINE
      					                    ON TAGOBJ.OBID = TAGDISCIPLINE.OBJOBID
      					                    AND TAGDISCIPLINE.PROPERTYDEFUID = 'ARMSENADiscipline'
      					                    AND TAGDISCIPLINE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
					                    LEFT OUTER JOIN SCHEMAOBJ AS TAGDISCIPLINEOBJ
      					                    ON TAGDISCIPLINE.STRVALUE = TAGDISCIPLINEOBJ.OBJUID
      					                    AND TAGDISCIPLINEOBJ.OBJDEFUID = 'EnumEnum'
      					                    AND TAGDISCIPLINEOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999'
					                    LEFT OUTER JOIN DATAOBJPR AS TAGPROPERTY
      					                    ON TAGOBJ.OBID = TAGPROPERTY.OBJOBID
      					                    AND TAGPROPERTY.TERMINATIONDATE = '9999/12/31-23:59:59:999'
					                    LEFT OUTER JOIN SCHEMAOBJ AS PROPERTYUOM
         					                    ON TAGPROPERTY.UOM = PROPERTYUOM.OBJUID
         					                    AND PROPERTYUOM.OBJDEFUID ='UoMEnum'
         					                    AND PROPERTYUOM.TERMINATIONDATE = '9999/12/31-23:59:59:999'
					                    LEFT OUTER JOIN SCHEMAOBJ AS PROPERTYENUM
         					                    ON TAGPROPERTY.STRVALUE = PROPERTYENUM.OBJUID
         					                    AND PROPERTYENUM.OBJDEFUID ='EnumEnum'
         					                    AND PROPERTYENUM.TERMINATIONDATE = '9999/12/31-23:59:59:999'
   			                    WHERE TAGOBJ.OBJDEFUID = 'FDWTAG'
		                    GROUP BY TAGOBJ.OBID, TAGOBJ.OBJUID, TAGOBJ.CONFIG) AS ALLTAG
                    INNER JOIN FGIP_5D_STEELSTRUCTURE AS STEEL
                    ON 
	                    ALLTAG.CONFIG = '{0}'
	                    AND STEEL.CONFIG = '{0}'  
                        AND ALLTAG.NAME = STEEL.ARM5DOBJSTEELSTRUCTURECONSISTENCYTAG
                 ", config
            );

            var all5DSteelStructureTagRelList = await _dbContext
                .FGIP_5D_TAG
                .FromSqlRaw(strQueryAll5DSteelStructureTagRel).AsNoTracking().ToListAsync();

            if (all5DSteelStructureTagRelList.Any())
            {
                var grouped5DSteelStructureTagRelData = all5DSteelStructureTagRelList
                    .GroupBy(r => new { r.OBID })
                    .Select(g => new FGIP_5D_TAG
                    {
                        OBID = g.Key.OBID,
                        OBJUID = g.Max(x => x.OBJUID),
                        CONFIG = g.Max(x => x.CONFIG),
                        Name = g.Max(x => x.Name),
                        Description = g.Max(x => x.Description),
                        SDAItemClassification = g.Max(x => x.SDAItemClassification),
                        ARMTagDiscipline = g.Max(x => x.ARMTagDiscipline),
                        ARMSENADiscipline = g.Max(x => x.ARMSENADiscipline),
                        CreationDate = g.Max(x => x.CreationDate),
                        LastUpdateDate = g.Max(x => x.LastUpdateDate),
                        ARM5DDISCIPLINE = g.Max(x => x.ARM5DDISCIPLINE),
                        ARM5DCATEGORIES = g.Max(x => x.ARM5DCATEGORIES)
                    })
                .ToList();

                _dbContext.FGIP_5D_TAG.AddRange(grouped5DSteelStructureTagRelData);
                _dbContext.SaveChanges();
            }
        }
        #endregion
    }
}

