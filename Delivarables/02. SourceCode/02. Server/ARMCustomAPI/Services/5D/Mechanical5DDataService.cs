using ARMCustomAPI.Data;
using ARMCustomAPI.Data._5D;
using Microsoft.EntityFrameworkCore;

namespace ARMCustomAPI.Services._5D
{
    public class Mechanical5DDataService
    {
        private const string DISCIPLINE_MECHANICAL = "Mechanical";
        private readonly ApplicationDbContext _dbContext;

        public Mechanical5DDataService(ApplicationDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        #region Implemented Methods
        public async Task RefreshCompletenessDataAsync(string config)
        {
            using var transaction = await _dbContext.Database.BeginTransactionAsync();

            try
            {
                await DeleteAllMechanical5DDataAsync(config);
                await DeleteAllMechanical5DTagRelDataAsync(config);
                await DeleteAllMechanical5DChartDataAsync(config);

                await InsertMechanical5DDataAsync(config);

                await transaction.CommitAsync();
            }
            catch (Exception)
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        public async Task<List<FGIP_5D_MECHANICAL>> Get5DMechanicalData(string config)
        {
            return await _dbContext.FGIP_5D_MECHANICAL.Where(x => x.CONFIG == config).OrderBy(x => x.ARM5DObjMechanicalCategories).ToListAsync();
        }

        public async Task<List<FGIP_5D_MECHANICAL>> Get5DMechanicalDataByConfigAndCategory(string config, string category)
        {
            return await _dbContext.FGIP_5D_MECHANICAL
                                   .Where(x => x.CONFIG == config && x.ARM5DObjMechanicalCategories == category)
                                   .OrderBy(x => x.ARM5DObjMechanicalCategories)
                                   .ToListAsync();
        }

        public async Task<List<FGIP_5D_CHART>> Get5DMechanicalChartDataByConfigAndDiscipline(string config, string discipline)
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
        public async Task DeleteAllMechanical5DDataAsync(string config)
        {
            await _dbContext.Database.ExecuteSqlRawAsync(string.Format("DELETE FROM FGIP_5D_MECHANICAL WHERE CONFIG = '{0}'", config));
        }

        public async Task DeleteAllMechanical5DTagRelDataAsync(string config)
        {
            await _dbContext.Database.ExecuteSqlRawAsync(string.Format("DELETE FROM FGIP_5D_TAG WHERE CONFIG = '{0}' AND ARM5DDISCIPLINE = '{1}'", config, DISCIPLINE_MECHANICAL));
        }

        public async Task DeleteAllMechanical5DChartDataAsync(string config)
        {
            await _dbContext.Database.ExecuteSqlRawAsync(string.Format("DELETE FROM FGIP_5D_CHART WHERE CONFIG = '{0}' AND DISCIPLINE = '{1}'", config, DISCIPLINE_MECHANICAL));
        }

        public async Task InsertMechanical5DDataAsync(string config)
        {
            // All 5D Mechanical 리스트
            string strQueryAll5DMechanical = string.Format(
                @"
                SELECT 
                    ME5D.OBID AS [OBID],
                    ME5D.OBJUID AS [OBJUID],
                    ME5D.CONFIG AS [CONFIG],
                    MAX(CASE WHEN ME5DPR.PROPERTYDEFUID = 'ARM5DObjMechanicalDiscipline' THEN ME5DPR.STRVALUE END) AS [ARM5DOBJMECHANICALDISCIPLINE],
	                MAX(CASE WHEN ME5DPR.PROPERTYDEFUID = 'ARM5DObjMechanicalCategories' THEN ME5DPR.STRVALUE END) AS [ARM5DOBJMECHANICALCATEGORIES],
	                MAX(CASE WHEN ME5DPR.PROPERTYDEFUID = 'ARM5DObjMechanicalItemNo' THEN ME5DPR.STRVALUE END) AS [ARM5DOBJMECHANICALITEMNO],
	                MAX(CASE WHEN ME5DPR.PROPERTYDEFUID = 'ARM5DObjMechanicalServiceName' THEN ME5DPR.STRVALUE END) AS [ARM5DOBJMECHANICALSERVICENAME],
	                MAX(CASE WHEN ME5DPR.PROPERTYDEFUID = 'ARM5DObjMechanicalMaterialCost' THEN ME5DPR.STRVALUE END) AS [ARM5DOBJMECHANICALMATERIALCOST],
                    MAX(CASE WHEN ME5DPR.PROPERTYDEFUID = 'ARM5DObjMechanicalInstallationCost' THEN ME5DPR.STRVALUE END) AS [ARM5DOBJMECHANICALINSTALLATIONCOST],
                    MAX(CASE WHEN ME5DPR.PROPERTYDEFUID = 'ARM5DObjMechanicalTotalCost' THEN ME5DPR.STRVALUE END) AS [ARM5DOBJMECHANICALTOTALCOST],    
                    MAX(CASE WHEN ME5DPR.PROPERTYDEFUID = 'ARM5DObjMechanicalRatio' THEN ME5DPR.STRVALUE END) AS [ARM5DOBJMECHANICALRATIO],
                    MAX(CASE WHEN ME5DPR.PROPERTYDEFUID = 'ARM5DObjMechanical3DMatching' THEN ME5DPR.STRVALUE END) AS [ARM5DOBJMECHANICAL3DMATCHING]
                FROM 
                    DATAOBJ AS ME5D
                INNER JOIN 
                    DATAOBJPR AS ME5DPR ON ME5DPR.OBJOBID = ME5D.OBID
                    AND ME5D.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                WHERE 
	                ME5D.CONFIG = '{0}'
                    AND ME5D.OBJDEFUID = 'ARM5DObjectMechanical'
                    AND ME5D.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                GROUP BY 
                    ME5D.OBID, ME5D.OBJUID, ME5D.CONFIG
                ", config
            );

            var all5DMechanicalList = await _dbContext
                .FGIP_5D_MECHANICAL
                .FromSqlRaw(strQueryAll5DMechanical).AsNoTracking().ToListAsync();

            if (all5DMechanicalList.Any())
            {
                // FGIP_5D_CIVIL
                _dbContext.FGIP_5D_MECHANICAL.AddRange(all5DMechanicalList);
                _dbContext.SaveChanges();

                //ChartData
                //1. Get Total Cost
                var totalCostSum = all5DMechanicalList.Sum(mechanicalData => _5DUtil.ConvertStringToNumber(mechanicalData.ARM5DObjMechanicalTotalCost));

                //2. Get Distinct Categories
                var distinctCategories = all5DMechanicalList
                                        .Select(mechanicalData => mechanicalData.ARM5DObjMechanicalCategories)
                                        .Distinct()
                                        .ToList();

                var chartDataList = new List<FGIP_5D_CHART>();
                foreach (var categories in distinctCategories)
                {
                    var totalCostSumForCategory = all5DMechanicalList
                                                    .Where(mechanicalData => mechanicalData.ARM5DObjMechanicalCategories == categories)
                                                    .Sum(mechanicalData => _5DUtil.ConvertStringToNumber(mechanicalData.ARM5DObjMechanicalTotalCost));
                    var percentage = totalCostSumForCategory / totalCostSum;

                    FGIP_5D_CHART chartItem = new FGIP_5D_CHART
                    {
                        OBID = Guid.NewGuid().ToString(),
                        CONFIG = config,
                        DISCIPLINE = DISCIPLINE_MECHANICAL,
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

            // 5D Mechanical - Tag rel 리스트
            string strQueryAll5DMechanicalTagRel = string.Format(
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
                        MECHANICAL.ARM5DOBJMECHANICALDISCIPLINE AS ARM5DDISCIPLINE,
                        MECHANICAL.ARM5DOBJMECHANICALCATEGORIES AS ARM5DCATEGORIES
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
                    INNER JOIN FGIP_5D_MECHANICAL AS MECHANICAL
                    ON 
	                    ALLTAG.CONFIG = '{0}'
	                    AND MECHANICAL.CONFIG = '{0}'                        
                        AND ALLTAG.NAME = MECHANICAL.ARM5DOBJMECHANICALITEMNO
                 ", config
            );

            var all5DMechanicalTagRelList = await _dbContext
                .FGIP_5D_TAG
                .FromSqlRaw(strQueryAll5DMechanicalTagRel).AsNoTracking().ToListAsync();

            if (all5DMechanicalTagRelList.Any())
            {
                var grouped5DMechanicalTagRelData = all5DMechanicalTagRelList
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

                _dbContext.FGIP_5D_TAG.AddRange(grouped5DMechanicalTagRelData);
                _dbContext.SaveChanges();
            }
        }
        #endregion
    }
}

